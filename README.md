# Cobranza ISP

Sistema de cobranza de internet (NetAndes Telecom, caso de estudio) construido con
**NestJS + PostgreSQL + Docker**, pensado para desplegarse en **Railway**.

## Requisitos
- Docker y Docker Compose
- Node.js 22 y npm (para desarrollo sin Docker)

## Cómo ejecutarlo (Docker)
```bash
cp .env.example .env        # y cambia DB_PASSWORD y JWT_SECRET
docker compose up --build
curl localhost:3000/health  # -> {"status":"ok"}
```
`docker compose` levanta siete contenedores: `db` (Postgres 16 con las bases lógicas
`cobranza`, `auth`, `clientes`, `notificaciones` y `gateway`), `rabbitmq`, `auth` (3004),
`clientes` (3005), `api` (3002), `notificaciones` (3003) y `gateway` (3000). El script
`docker/init-db.sql` crea las bases de los servicios **solo con el volumen vacío**; si ya
tenías datos, créalas a mano (ver el propio script).

## Demo local con AWS Emulator (M8)

Para mostrar el sistema "como si estuviera desplegado" sin una cuenta de AWS:

```bash
./scripts/demo-aws/levantar.sh
```

Levanta un **AWS Emulator** local (`https://127.0.0.1:9297`), aprovisiona S3, SES y
Secrets Manager, arranca el stack y ejecuta el flujo completo: login, plan, cliente,
contrato, cobro, pago y recordatorio por correo. La evidencia queda en S3
(`comprobantes/pago-*.json` y `correos/recordatorio-*.json`).

La integración está acotada a `notificaciones-service` y solo se activa con `DEMO_AWS=true`.
PostgreSQL y RabbitMQ siguen siendo reales. Guía completa, límites y solución de problemas
en [`DEMO-AWS.md`](DEMO-AWS.md).

## Desarrollo sin Docker
```bash
npm install
npm run start:dev           # monolito en :3000 (proxy de /auth, /roles, /planes, /clientes y /contratos)
npm run start:dev:auth      # auth-service en :3002 (DATABASE_URL propia o DB_NAME_AUTH=auth)
npm run start:dev:clientes  # clientes-service en :3001 (DB_NAME_CLIENTES=clientes)
npm run start:dev:gateway   # gateway-service en :3000 (DB_NAME_GATEWAY=gateway)
```

## Pruebas y base de datos
```bash
npx prisma migrate deploy                        # monolito (apps/monolito)
npm run test                                     # unitarias del monolito
npm run test:notificaciones                      # unitarias de notificaciones
npm run test:auth                                # unitarias de auth
npm run test:clientes                            # unitarias de clientes
npm run test:cobranza                            # unitarias de cobranza
npm run test:gateway                             # unitarias de gateway
npm run test:e2e                                 # e2e del monolito
npm run test:e2e:auth                            # e2e de auth (BD auth migrada)
npm run test:e2e:clientes                        # e2e de clientes (BD clientes migrada)
npm run test:e2e:cobranza                        # e2e de cobranza (BD cobranza_svc migrada)
npm run test:e2e:gateway                         # e2e de gateway (BD gateway migrada)
npm run lint:all                                 # linter de los seis servicios
npm run build:all                                # compilación de los seis servicios
```
Los e2e esperan una base migrada. Para aislarlos en local:
```bash
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/cobranza_e2e npx prisma migrate deploy --schema apps/monolito/prisma/schema.prisma
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/auth_e2e     npx prisma migrate deploy --schema apps/auth-service/prisma/schema.prisma
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/clientes_e2e npx prisma migrate deploy --schema apps/clientes-service/prisma/schema.prisma
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/cobranza_svc_e2e npx prisma migrate deploy --schema apps/cobranza-service/prisma/schema.prisma
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/gateway_e2e   npx prisma migrate deploy --schema apps/gateway-service/prisma/schema.prisma
```

### Copiar los datos del monolito a clientes-service (M3)
Antes de cortar el tráfico de clientes, copia y verifica (idempotente):
```bash
ORIGEN_DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/cobranza \
DESTINO_DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/clientes \
node apps/clientes-service/scripts/copiar-desde-monolito.mjs

# Solo comparar, sin escribir
... node apps/clientes-service/scripts/copiar-desde-monolito.mjs --verificar
```
El script conserva ids y fechas, ajusta las secuencias y falla si los conteos o la suma de
precios no coinciden. Durante M3 el monolito espeja en su base local lo que se escribe en
clientes-service para que la generación de cobros siga funcionando.

## Despliegue en Railway (Slice 7 + M1 + M2 + M3)
El sistema son seis servicios (monolito API + auth-service + clientes-service +
cobranza-service + notificaciones-service + gateway-service) más el broker RabbitMQ y
PostgreSQL. El cliente Prisma se genera dentro del `build` de cada workspace
(`prisma generate`), así que el build funciona igual en Railway, Docker y CI sin pasos manuales.
El arranque de producción aplica migraciones pendientes y ejecuta `dist/main.js` (no recompila
en runtime). Desde M2 el monolito valida el JWT de forma stateless y hace de **proxy temporal**
de `/auth` y `/roles` hacia `auth-service`; desde M3 hace lo mismo con `/planes`, `/clientes` y
`/contratos` hacia `clientes-service`; desde M4 hace lo mismo con `/cobros`, `/pagos` y
`/recordatorios` hacia `cobranza-service`. En M5 el gateway asume todo el enrutamiento
y el monolito deja de ser proxy.

### Builders soportados
- **Railpack (raíz del repo)**: Railway detecta el monorepo (`workspaces`), ejecuta `npm run build`
  y `npm run start` de la raíz. La versión de Node se fija con `.nvmrc` (22). Sirve para `api`.
- **Dockerfile por servicio (recomendado)**: más reproducible y es el que usan `docker compose`
  y el despliegue multi-servicio. El contexto de build es la **raíz** del repo, no la carpeta
  del servicio.

### 1. Conecta el repo y elige la rama
Conecta `JuanAldairRamirezMendez/cobranza-isp` y despliega desde `main` (o `dev` para staging).

### 2. Servicios en Railway
| Servicio | Dockerfile | Healthcheck | Puerto |
|---|---|---|---|
| `api` (monolito) | `apps/monolito/Dockerfile` | `/health` | 3000 |
| `auth` | `apps/auth-service/Dockerfile` | `/health` | 3002 |
| `clientes` | `apps/clientes-service/Dockerfile` | `/health` | 3001 |
| `cobranza` | `apps/cobranza-service/Dockerfile` | `/health` | 3005 |
| `notificaciones` | `apps/notificaciones-service/Dockerfile` | `/notificaciones` | 3000 |
| `gateway` | `apps/gateway-service/Dockerfile` | `/health` | 3000 |
| `rabbitmq` | imagen `rabbitmq:3.13-management-alpine` | — | 5672 |
| `postgres` | servicio PostgreSQL de Railway | — | 5432 |

### 3. Variables de entorno (sin secretos en el repo)
- **api** (monolito - proxy temporal hasta M5 completo):
  - `DATABASE_URL` (referencia al Postgres de Railway, base `cobranza`)
  - `JWT_SECRET` (≥32 caracteres; el **mismo** que en auth)
  - `JWT_EXPIRES_IN=1h`
  - `AUTH_SERVICE_URL=http://auth.railway.internal:3002` (red privada; fija `PORT=3002` en auth)
  - `CLIENTES_SERVICE_URL=http://clientes.railway.internal:3001` (red privada)
  - `COBRANZA_SERVICE_URL=http://cobranza.railway.internal:3005` (red privada)
  - `NOTIFICACIONES_SERVICE_URL=http://notificaciones.railway.internal:3003` (red privada)
  - `INTERNO_TOKEN` (el mismo que en clientes/cobranza; protege las rutas `/interno`)
  - `RABBITMQ_URL` (referencia al RabbitMQ, p.ej. `amqp://usuario:clave@host:5672`)
  - `PORT` la inyecta Railway (no la configures)
- **auth**:
  - `DATABASE_URL` (misma instancia, base lógica `auth`; crea la BD y apunta la URL a ella)
  - `JWT_SECRET` (el mismo que api)
  - `JWT_EXPIRES_IN=1h`
  - `PORT=3002` (fijo, para que `AUTH_SERVICE_URL` sea predecible)
  - `ADMIN_CORREO`, `ADMIN_PASSWORD`, `ADMIN_NOMBRE` (siembra idempotente del primer admin)
- **clientes**:
  - `DATABASE_URL` (misma instancia, base lógica `clientes`)
  - `JWT_SECRET` (el mismo que api)
  - `INTERNO_TOKEN` (el mismo que api)
  - `RABBITMQ_URL` (publica los eventos de contrato)
  - `PORT=3001` (fijo, para que `CLIENTES_SERVICE_URL` sea predecible)
- **cobranza**:
  - `DATABASE_URL` (misma instancia, base lógica `cobranza_svc`)
  - `JWT_SECRET` (el mismo que api)
  - `INTERNO_TOKEN` (el mismo que api)
  - `RABBITMQ_URL` (consume eventos de contrato de clientes-service)
  - `CLIENTES_SERVICE_URL=http://clientes.railway.internal:3001` (para validaciones)
  - `PORT=3005` (fijo, para que `COBRANZA_SERVICE_URL` sea predecible)
- **notificaciones**:
  - `DATABASE_URL` (misma instancia, base lógica `notificaciones`)
  - `RABBITMQ_URL` (referencia al RabbitMQ)
  - `PORT` la inyecta Railway (no la configures)
- **gateway** (M5 - punto de entrada único):
  - `DATABASE_URL` (misma instancia, base lógica `gateway` - solo health check)
  - `JWT_SECRET` (el mismo que api)
  - `JWT_EXPIRES_IN=1h`
  - `AUTH_SERVICE_URL=http://auth.railway.internal:3002`
  - `CLIENTES_SERVICE_URL=http://clientes.railway.internal:3001`
  - `COBRANZA_SERVICE_URL=http://cobranza.railway.internal:3005`
  - `NOTIFICACIONES_SERVICE_URL=http://notificaciones.railway.internal:3003`
  - `INTERNO_TOKEN` (el mismo que api)
  - `PORT=3000` (fijo, para que `GATEWAY_URL` sea predecible)
- **rabbitmq**:
  - `RABBITMQ_DEFAULT_USER`, `RABBITMQ_DEFAULT_PASS` (usuario/clave para la URL AMQP)

### 4. Config de cada servicio
- Builder:
  - `api`: **Dockerfile** (`apps/monolito/Dockerfile`, contexto raíz) o **Railpack** (raíz del repo).
  - `auth`: **Dockerfile** (`apps/auth-service/Dockerfile`, contexto raíz).
  - `clientes`: **Dockerfile** (`apps/clientes-service/Dockerfile`, contexto raíz).
  - `cobranza`: **Dockerfile** (`apps/cobranza-service/Dockerfile`, contexto raíz).
  - `notificaciones`: **Dockerfile** (`apps/notificaciones-service/Dockerfile`, contexto raíz).
  - `gateway`: **Dockerfile** (`apps/gateway-service/Dockerfile`, contexto raíz).
- Build Command / Start Command: los del `package.json` (no los sobreescribas en el dashboard).
- Healthcheck Path: según la tabla
- Región: US West; Réplicas: 1 (la generación de cobros y los consumidores no son multi-réplica)
- Restart: On Failure
- Dominio público: **Generate Domain** (solo en `gateway`; `api`, `auth`, `clientes`, `cobranza` y `notificaciones` quedan internos)

### 5. Verificación
```bash
curl https://<dominio-gateway>/health              # -> {"status":"ok", "service":"gateway"}
curl -X POST https://<dominio-gateway>/auth/login \
  -H 'content-type: application/json' \
  -d '{"correo":"admin@ejemplo.pe","contrasena":"..."}'   # -> {"access_token":"<jwt>"}
curl https://<dominio-gateway>/auth/perfil -H "Authorization: Bearer <jwt>"  # -> {id, rol, correo}
curl https://<dominio-gateway>/planes -H "Authorization: Bearer <jwt>"       # -> lista de planes
curl https://<dominio-gateway>/cobros/resumen -H "Authorization: Bearer <jwt>" # -> resumen cobros
# Generar cobro vía gateway y ver el recordatorio en la BD notificaciones
```

### Respaldos y restauración (RPO/RTO)
Railway ofrece respaldos limitados frente a RDS. **Pendiente**: documentar y **probar una
restauración** (un respaldo nunca restaurado no cuenta). Verificar en la documentación oficial
de Railway y registrar la prueba en `BUILD-LOG.md` antes de producción.

## Estado
Ver `AGENTS.md` (convenciones y decisiones) y la lista de avance allí.
