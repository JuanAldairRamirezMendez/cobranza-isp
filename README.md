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

## Despliegue en Railway (Slice 7)
El servicio usa el `Dockerfile` (builder **Dockerfile**, no Railpack). El contenedor
aplica migraciones (`prisma migrate deploy`) y luego arranca; la salud se expone en `/health`.

1. Conecta el repo `JuanAldairRamirezMendez/cobranza-isp`, rama `main`.
2. Añade un servicio **PostgreSQL** de Railway y, en el servicio de la API, crea la variable
   `DATABASE_URL` por **referencia** al Postgres.
3. Variables de la API (sin secretos en el repo):
   - `DATABASE_URL` (referencia al Postgres)
   - `JWT_SECRET` (≥32 caracteres; genera con `openssl rand -base64 32`)
   - `JWT_EXPIRES_IN=1h`
   - `PORT` la inyecta Railway (no la configures)
4. Config del servicio:
   - Builder: **Dockerfile**
   - Healthcheck Path: `/health`
   - Región: US West; Réplicas: 1 (una sola instancia: la generación de cobros no es multi-réplica)
   - Restart: On Failure
   - Dominio público: **Generate Domain**
5. Primer administrador (opcional): define `ADMIN_CORREO`, `ADMIN_PASSWORD`, `ADMIN_NOMBRE`
   y ejecuta `npm run seed:admin` contra la BD (local o remota).
6. Verifica: `curl https://<tu-dominio>/health` → `{"status":"ok"}`.

### Respaldos y restauración (RPO/RTO)
Railway ofrece respaldos limitados frente a RDS. **Pendiente**: documentar y **probar una
restauración** (un respaldo nunca restaurado no cuenta). Verificar en la documentación oficial
de Railway y registrar la prueba en `BUILD-LOG.md` antes de producción.

## Estado
Ver `AGENTS.md` (convenciones y decisiones) y la lista de avance allí.
