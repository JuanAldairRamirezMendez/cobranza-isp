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
`docker compose` levanta seis contenedores: `db` (Postgres 16 con las bases lógicas
`cobranza`, `auth`, `clientes` y `notificaciones`), `rabbitmq`, `auth` (3004), `clientes`
(3005), `api` (3002) y `notificaciones` (3003). El script `docker/init-db.sql` crea las
bases de los servicios **solo con el volumen vacío**; si ya tenías datos, créalas a mano
(ver el propio script).

## Desarrollo sin Docker
```bash
npm install
npm run start:dev           # monolito en :3000 (proxy de /auth, /roles, /planes, /clientes y /contratos)
npm run start:dev:auth      # auth-service en :3002 (DATABASE_URL propia o DB_NAME_AUTH=auth)
npm run start:dev:clientes  # clientes-service en :3001 (DB_NAME_CLIENTES=clientes)
```

## Pruebas y base de datos
```bash
npx prisma migrate deploy                        # monolito (apps/monolito)
npm run test                                     # unitarias del monolito
npm run test:notificaciones                      # unitarias de notificaciones
npm run test:auth                                # unitarias de auth
npm run test:clientes                            # unitarias de clientes
npm run test:e2e                                 # e2e del monolito
npm run test:e2e:auth                            # e2e de auth (BD auth migrada)
npm run test:e2e:clientes                        # e2e de clientes (BD clientes migrada)
npm run lint:all                                 # linter de los cuatro servicios
npm run build:all                                # compilación de los cuatro servicios
```
Los e2e esperan una base migrada. Para aislarlos en local:
```bash
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/cobranza_e2e npx prisma migrate deploy --schema apps/monolito/prisma/schema.prisma
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/auth_e2e     npx prisma migrate deploy --schema apps/auth-service/prisma/schema.prisma
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/clientes_e2e npx prisma migrate deploy --schema apps/clientes-service/prisma/schema.prisma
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
El sistema son cuatro servicios (monolito API + auth-service + clientes-service +
notificaciones-service) más el broker RabbitMQ y PostgreSQL. El cliente Prisma se genera dentro del `build` de cada workspace
(`prisma generate`), así que el build funciona igual en Railway, Docker y CI sin pasos manuales.
El arranque de producción aplica migraciones pendientes y ejecuta `dist/main.js` (no recompila
en runtime). Desde M2 el monolito valida el JWT de forma stateless y hace de **proxy temporal**
de `/auth` y `/roles` hacia `auth-service`; desde M3 hace lo mismo con `/planes`, `/clientes` y
`/contratos` hacia `clientes-service`. En M5 el gateway asumirá ese enrutamiento.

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
| `notificaciones` | `apps/notificaciones-service/Dockerfile` | `/notificaciones` | 3000 |
| `rabbitmq` | imagen `rabbitmq:3.13-management-alpine` | — | 5672 |
| `postgres` | servicio PostgreSQL de Railway | — | 5432 |

### 3. Variables de entorno (sin secretos en el repo)
- **api**:
  - `DATABASE_URL` (referencia al Postgres de Railway, base `cobranza`)
  - `JWT_SECRET` (≥32 caracteres; el **mismo** que en auth)
  - `JWT_EXPIRES_IN=1h`
  - `AUTH_SERVICE_URL=http://auth.railway.internal:3002` (red privada; fija `PORT=3002` en auth)
  - `CLIENTES_SERVICE_URL=http://clientes.railway.internal:3001` (red privada)
  - `INTERNO_TOKEN` (el mismo que en clientes; protege las rutas `/interno`)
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
- **notificaciones**:
  - `DATABASE_URL` (misma instancia, base lógica `notificaciones`)
  - `RABBITMQ_URL` (referencia al RabbitMQ)
  - `PORT` la inyecta Railway (no la configures)
- **rabbitmq**:
  - `RABBITMQ_DEFAULT_USER`, `RABBITMQ_DEFAULT_PASS` (usuario/clave para la URL AMQP)

### 4. Config de cada servicio
- Builder:
  - `api`: **Dockerfile** (`apps/monolito/Dockerfile`, contexto raíz) o **Railpack** (raíz del repo).
  - `auth`: **Dockerfile** (`apps/auth-service/Dockerfile`, contexto raíz).
  - `clientes`: **Dockerfile** (`apps/clientes-service/Dockerfile`, contexto raíz).
  - `notificaciones`: **Dockerfile** (`apps/notificaciones-service/Dockerfile`, contexto raíz).
- Build Command / Start Command: los del `package.json` (no los sobreescribas en el dashboard).
- Healthcheck Path: según la tabla
- Región: US West; Réplicas: 1 (la generación de cobros y los consumidores no son multi-réplica)
- Restart: On Failure
- Dominio público: **Generate Domain** (solo en `api`; `auth`, `clientes` y `notificaciones` quedan internos)

### 5. Verificación
```bash
curl https://<dominio-api>/health              # -> {"status":"ok"}
curl -X POST https://<dominio-api>/auth/login \
  -H 'content-type: application/json' \
  -d '{"correo":"admin@ejemplo.pe","contrasena":"..."}'   # -> {"acceso":"<jwt>"}
curl https://<dominio-api>/auth/perfil -H "Authorization: Bearer <jwt>"  # -> {id, rol, correo}
# Generar cobro en la API y ver el recordatorio en la BD notificaciones
```

### Respaldos y restauración (RPO/RTO)
Railway ofrece respaldos limitados frente a RDS. **Pendiente**: documentar y **probar una
restauración** (un respaldo nunca restaurado no cuenta). Verificar en la documentación oficial
de Railway y registrar la prueba en `BUILD-LOG.md` antes de producción.

## Estado
Ver `AGENTS.md` (convenciones y decisiones) y la lista de avance allí.
