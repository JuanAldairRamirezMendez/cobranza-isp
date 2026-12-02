# Guía de Despliegue en Railway (Fase M7)

## Arquitectura de despliegue

Como es una arquitectura de **microservicios** (monorepo con 6 servicios + RabbitMQ + 5 bases de datos PostgreSQL), en Railway se debe crear **un servicio por cada aplicación**.

### Servicios a crear en Railway

| Servicio Railway | Root Directory | Puerto interno | Base de datos | Red pública |
|-----------------|----------------|----------------|---------------|-------------|
| `gateway-service` | `apps/gateway-service` | 3000 | `gateway` (HealthCheck) | **Sí** (puerto 8080) |
| `auth-service` | `apps/auth-service` | 3002 | `auth` | No (solo privada) |
| `clientes-service` | `apps/clientes-service` | 3003 | `clientes` | No (solo privada) |
| `cobranza-service` | `apps/cobranza-service` | 3005 | `cobranza_svc` | No (solo privada) |
| `notificaciones-service` | `apps/notificaciones-service` | 3001 | `notificaciones` | No (solo privada) |
| `monolito` (legacy) | `apps/monolito` | 3000 | `cobranza` | No (solo privada) |
| `rabbitmq` | (imagen oficial) | 5672 / 15672 | — | No (solo privada) |

> **Nota**: El `monolito` se mantiene temporalmente hasta el corte final (migración completa de claves foráneas). Puede desactivarse después.

---

## Paso a paso en el Dashboard de Railway

### 1. Crear el proyecto y añadir servicios

1. En Railway, **New Project** → **Deploy from GitHub repo** → selecciona `JuanAldairRamirezMendez/cobranza-isp` → rama `main`.
2. Railway detectará el `Dockerfile` en la raíz. **No lo uses para el proyecto completo**.
3. En su lugar, **Add Service** → **GitHub Repo** (mismo repo) para **cada** microservicio:
   - **Service Name**: `gateway-service`
   - **Root Directory**: `apps/gateway-service`
   - **Branch**: `main`
   - Repite para `auth-service`, `clientes-service`, `cobranza-service`, `notificaciones-service`, `monolito`.

### 2. Añadir bases de datos PostgreSQL

Por cada servicio que la requiera (todos menos `gateway-service` y `rabbitmq`):
1. **Add Service** → **Database** → **PostgreSQL**.
2. Nombra la base según la tabla: `db-auth`, `db-clientes`, `db-cobranza`, `db-notificaciones`, `db-monolito`, `db-gateway`.
3. Railway inyecta automáticamente `DATABASE_URL` como variable de entorno en el servicio conectado.

### 3. Añadir RabbitMQ

1. **Add Service** → **Docker Image** → `rabbitmq:3.13-management-alpine`.
2. Variables de entorno recomendadas:
   ```
   RABBITMQ_DEFAULT_USER=guest
   RABBITMQ_DEFAULT_PASS=guest
   ```
3. Puerto interno: `5672` (AMQP), `15672` (Management UI, opcional).

### 4. Configurar variables de entorno por servicio

#### Variables compartidas (añadir en **cada** servicio)
```
NODE_ENV=production
JWT_SECRET=<clave-segura-32-chars-minimo>
JWT_EXPIRES_IN=1h
INTERNO_TOKEN=<token-interno-compartido-32-chars>
RABBITMQ_URL=amqp://guest:guest@rabbitmq.railway.internal:5672
```

> **Importante**: Usa el nombre DNS interno de Railway (`rabbitmq.railway.internal`) para la conexión entre servicios.

#### Variables específicas por servicio

| Servicio | Variables adicionales |
|----------|----------------------|
| `gateway-service` | `PORT=3000`, `AUTH_SERVICE_URL=http://auth-service.railway.internal:3002`, `CLIENTES_SERVICE_URL=http://clientes-service.railway.internal:3003`, `COBRANZA_SERVICE_URL=http://cobranza-service.railway.internal:3005`, `NOTIFICACIONES_SERVICE_URL=http://notificaciones-service.railway.internal:3001` |
| `auth-service` | `PORT=3002`, `ADMIN_CORREO`, `ADMIN_PASSWORD`, `ADMIN_NOMBRE` |
| `clientes-service` | `PORT=3003` |
| `cobranza-service` | `PORT=3005` |
| `notificaciones-service` | `PORT=3001` |
| `monolito` | `PORT=3000` |

### 5. Configurar Networking

- **gateway-service**: **Public Networking** habilitado → **Port 3000** (Railway mapea a 8080 externo).
- **Todos los demás**: **Private Networking** únicamente.
  - Se comunican vía DNS interno: `<service-name>.railway.internal:<puerto-interno>`.

### 6. Healthcheck Path

En la pestaña **Settings** → **Healthcheck** de cada servicio:
- `gateway-service`: `/health`
- `auth-service`: `/health`
- `clientes-service`: `/health`
- `cobranza-service`: `/health`
- `notificaciones-service`: `/health`
- `monolito`: `/health`

Timeout recomendado: `30s`.

### 7. Build y Start Command (Railpack)

Railpack detecta automáticamente:
- `package.json` con `prisma generate && nest build` en `build`.
- `node dist/main.js` en `start`.

**No es necesario sobrescribir** `Build Command` ni `Start Command` salvo que fallen.

### 8. Auto-deploys y CI

- En cada servicio: **Settings** → **Auto-deploys** → **Wait for CI** → **Enabled**.
- Esto asegura que solo se despliegue si el workflow de GitHub Actions (CI) pasa en `main`.

---

## Orden de despliegue recomendado

1. Bases de datos PostgreSQL (se crean solas al añadir el servicio DB).
2. `rabbitmq` (servicio Docker).
3. `auth-service`, `clientes-service`, `cobranza-service`, `notificaciones-service`, `monolito` (en paralelo, dependen de DB + RabbitMQ).
4. `gateway-service` (último, depende de todos los anteriores).

---

## Verificación post-despliegue

1. **Gateway público**: `https://cobranza-isp-production.up.railway.app/health` → `{"status":"ok"}`.
2. **Logs estructurados**: En la pestaña **Logs** de cada servicio, verás JSON (pino).
3. **Comunicación interna**: Prueba `GET /auth/perfil` con token válido → debe responder 200.
4. **Eventos RabbitMQ**: Revisa logs de `cobranza-service` y `notificaciones-service` para confirmar consumo de `ContratoActivado`.

---

## Rollback y Troubleshooting

- **Rollback**: En **Deployments** → clic en despliegue anterior → **Redeploy**.
- **Logs**: Pestaña **Logs** (tiempo real) o **Metrics** para CPU/RAM.
- **Variables sensibles**: Nunca commitees `.env`. Usa **Variables** en el dashboard de Railway.
- **Migraciones**: El `start` command ejecuta `prisma migrate deploy` automáticamente (ver `package.json` de cada servicio).

---

## Próximos pasos (post-M7)

- [ ] Configurar alertas en **Observability** → **Tracing** / **Metrics**.
- [ ] Añadir CDN / Edge Rules si el tráfico lo requiere.
- [ ] Desactivar `monolito` tras validar migración completa de FK.
- [ ] Documentar runbooks de incidencias comunes.