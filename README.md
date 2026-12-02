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
`docker compose` levanta cuatro contenedores: `db` (Postgres 16 con las bases lógicas
`cobranza`, `auth` y `notificaciones`), `rabbitmq`, `auth` (puerto 3004) y `api`
(puerto 3000) + `notificaciones` (puerto 3003). El script `docker/init-db.sql` crea las
bases de los servicios **solo con el volumen vacío**; si ya tenías datos, créalas a mano
(ver el propio script).

## Desarrollo sin Docker
```bash
npm install
npm run start:dev        # monolito en :3000 (requiere auth-service para /auth y /roles)
npm run start:dev:auth   # auth-service en :3002 (DATABASE_URL propia o DB_NAME_AUTH=auth)
```

## Pruebas y base de datos
```bash
npx prisma migrate deploy                        # monolito (apps/monolito)
npm run test                                     # unitarias del monolito
npm run test:notificaciones                      # unitarias de notificaciones
npm run test:auth                                # unitarias de auth
npm run test:e2e                                 # e2e del monolito
npm run test:e2e:auth                            # e2e de auth (BD auth migrada)
npm run lint:all                                 # linter de los tres servicios
npm run build:all                                # compilación de los tres servicios
```
Los e2e esperan una base migrada. Para aislarlos en local:
```bash
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/cobranza_e2e npx prisma migrate deploy --schema apps/monolito/prisma/schema.prisma
DATABASE_URL=postgresql://app:<clave>@127.0.0.1:5433/auth_e2e     npx prisma migrate deploy --schema apps/auth-service/prisma/schema.prisma
```

## Despliegue en Railway (Slice 7 + M1 + M2)
El sistema son tres servicios (monolito API + auth-service + notificaciones-service) más el
broker RabbitMQ y PostgreSQL. El cliente Prisma se genera dentro del `build` de cada workspace
(`prisma generate`), así que el build funciona igual en Railway, Docker y CI sin pasos manuales.
El arranque de producción aplica migraciones pendientes y ejecuta `dist/main.js` (no recompila
en runtime). Desde M2 el monolito valida el JWT de forma stateless y hace de **proxy temporal**
de `/auth` y `/roles` hacia `auth-service`; en M5 el gateway asumirá ese enrutamiento.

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
| `notificaciones` | `apps/notificaciones-service/Dockerfile` | `/notificaciones` | 3000 |
| `rabbitmq` | imagen `rabbitmq:3.13-management-alpine` | — | 5672 |
| `postgres` | servicio PostgreSQL de Railway | — | 5432 |

### 3. Variables de entorno (sin secretos en el repo)
- **api**:
  - `DATABASE_URL` (referencia al Postgres de Railway, base `cobranza`)
  - `JWT_SECRET` (≥32 caracteres; el **mismo** que en auth)
  - `JWT_EXPIRES_IN=1h`
  - `AUTH_SERVICE_URL=http://auth.railway.internal:3002` (red privada; fija `PORT=3002` en auth)
  - `RABBITMQ_URL` (referencia al RabbitMQ, p.ej. `amqp://usuario:clave@host:5672`)
  - `PORT` la inyecta Railway (no la configures)
- **auth**:
  - `DATABASE_URL` (misma instancia, base lógica `auth`; crea la BD y apunta la URL a ella)
  - `JWT_SECRET` (el mismo que api)
  - `JWT_EXPIRES_IN=1h`
  - `PORT=3002` (fijo, para que `AUTH_SERVICE_URL` sea predecible)
  - `ADMIN_CORREO`, `ADMIN_PASSWORD`, `ADMIN_NOMBRE` (siembra idempotente del primer admin)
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
  - `notificaciones`: **Dockerfile** (`apps/notificaciones-service/Dockerfile`, contexto raíz).
- Build Command / Start Command: los del `package.json` (no los sobreescribas en el dashboard).
- Healthcheck Path: según la tabla
- Región: US West; Réplicas: 1 (la generación de cobros y los consumidores no son multi-réplica)
- Restart: On Failure
- Dominio público: **Generate Domain** (solo en `api`; `auth` y `notificaciones` quedan internos)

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
