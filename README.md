# Cobranza ISP

Sistema de cobranza de internet (NetAndes Telecom, caso de estudio) construido con
**NestJS + PostgreSQL + Docker**, pensado para desplegarse en **Railway**.

## Requisitos
- Docker y Docker Compose
- Node.js 22 y npm (para desarrollo sin Docker)

## Cómo ejecutarlo (Docker)
```bash
cp .env.example .env        # y cambia DB_PASSWORD
docker compose up --build
curl localhost:3000/health  # -> {"status":"ok"}
```

## Desarrollo sin Docker
```bash
npm install
npm run start:dev
```

## Pruebas y base de datos
```bash
npx prisma migrate deploy                     # aplica migraciones en BD local
DB_NAME=cobranza_test npx prisma migrate deploy  # prepara BD de pruebas e2e
npm test                                      # unitarias
npm run test:e2e                              # extremo a extremo (usa cobranza_test)
npm run lint                                  # linter
npm run build                                 # compilación
```

## Despliegue en Railway (Slice 7 + M1)
El sistema son dos servicios (monolito API + notificaciones-service) más el broker RabbitMQ.
El cliente Prisma se genera dentro del `build` de cada workspace (`prisma generate`), así que
el build funciona igual en Railway, Docker y CI sin pasos manuales. El arranque de producción
(`npm start`) aplica migraciones pendientes y ejecuta `dist/main.js` (no recompila en runtime).

### Builders soportados
- **Railpack (raíz del repo)**: Railway detecta el monorepo (`workspaces`), ejecuta `npm run build`
  y `npm run start` de la raíz. La versión de Node se fija con `.nvmrc` (22). Sirve para `api`.
- **Dockerfile por servicio (recomendado)**: más reproducible y es el que usan `docker compose`
  y el despliegue multi-servicio. El contexto de build es la **raíz** del repo, no la carpeta
  del servicio (`dockerfile: apps/monolito/Dockerfile` o `apps/notificaciones-service/Dockerfile`).

### 1. Conecta el repo y elige la rama
Conecta `JuanAldairRamirezMendez/cobranza-isp` y despliega desde `main` (o `dev` para staging).

### 2. Servicios en Railway
| Servicio | Dockerfile | Healthcheck | Puerto |
|---|---|---|---|
| `api` (monolito) | `apps/monolito/Dockerfile` | `/health` | 3000 |
| `notificaciones` | `apps/notificaciones-service/Dockerfile` | `/notificaciones` | 3000 |
| `rabbitmq` | imagen `rabbitmq:3.13-management-alpine` | — | 5672 |
| `postgres` | servicio PostgreSQL de Railway | — | 5432 |

### 3. Variables de entorno (sin secretos en el repo)
- **api**:
  - `DATABASE_URL` (referencia al Postgres de Railway)
  - `JWT_SECRET` (≥32 caracteres; genera con `openssl rand -base64 32`)
  - `JWT_EXPIRES_IN=1h`
  - `RABBITMQ_URL` (referencia al RabbitMQ, p.ej. `amqp://usuario:clave@host:5672`)
  - `PORT` la inyecta Railway (no la configures)
- **notificaciones**:
  - `DATABASE_URL` (referencia al mismo Postgres, pero base lógica `notificaciones`:
    Railway crea una BD por servicio; crea la BD `notificaciones` y apunta la URL a ella)
  - `RABBITMQ_URL` (referencia al RabbitMQ)
  - `PORT` la inyecta Railway (no la configures)
- **rabbitmq**:
  - `RABBITMQ_DEFAULT_USER`, `RABBITMQ_DEFAULT_PASS` (usuario/clave para la URL AMQP)

### 4. Config de cada servicio
- Builder:
  - `api`: **Dockerfile** (`apps/monolito/Dockerfile`, contexto raíz) o **Railpack** (raíz del repo).
  - `notificaciones`: **Dockerfile** (`apps/notificaciones-service/Dockerfile`, contexto raíz).
- Build Command / Start Command: los del `package.json` (no los sobreescribas en el dashboard).
- Healthcheck Path: según la tabla
- Región: US West; Réplicas: 1 (la generación de cobros y los consumidores no son multi-réplica)
- Restart: On Failure
- Dominio público: **Generate Domain** (solo en `api`; `notificaciones` queda interno)

### 5. Verificación
```bash
curl https://<dominio-api>/health              # -> {"status":"ok"}
curl https://<dominio-api>/notificaciones      # solo si expones notificaciones
# Generar cobro en la API y ver el recordatorio en la BD notificaciones (o GET /notificaciones si se expone)
```

### Respaldos y restauración (RPO/RTO)
Railway ofrece respaldos limitados frente a RDS. **Pendiente**: documentar y **probar una
restauración** (un respaldo nunca restaurado no cuenta). Verificar en la documentación oficial
de Railway y registrar la prueba en `BUILD-LOG.md` antes de producción.

## Estado
Ver `AGENTS.md` (convenciones y decisiones) y la lista de avance allí.
