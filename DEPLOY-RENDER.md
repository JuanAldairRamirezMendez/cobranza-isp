# Guía de Despliegue en Render (Fase M7 - Adaptado de Railway)

## Arquitectura de despliegue en Render

Render organiza los recursos en **Projects** (proyectos). Cada Project agrupa servicios que comparten red privada y variables de entorno. Para nuestra arquitectura de microservicios (monorepo con 6 servicios + RabbitMQ + 6 bases de datos PostgreSQL), crearemos **un Project** y dentro **un servicio por cada aplicación**.

### Servicios a crear en Render

| Servicio Render | Tipo | Root Directory | Puerto interno | Base de datos | Red |
|-----------------|------|----------------|----------------|---------------|-----|
| `gateway-service` | **Web Service** (Público) | `apps/gateway-service` | 3000 | `gateway` (HealthCheck) | Pública |
| `auth-service` | **Private Service** | `apps/auth-service` | 3002 | `db-auth` | Privada |
| `clientes-service` | **Private Service** | `apps/clientes-service` | 3003 | `db-clientes` | Privada |
| `cobranza-service` | **Private Service** | `apps/cobranza-service` | 3005 | `db-cobranza` | Privada |
| `notificaciones-service` | **Private Service** | `apps/notificaciones-service` | 3001 | `db-notificaciones` | Privada |
| `monolito` | **Private Service** | `apps/monolito` | 3000 | `db-monolito` | Privada |
| `rabbitmq` | **Private Service (Docker)** | — | 5672 / 15672 | — | Privada |

> **Nota**: El `monolito` se mantiene temporalmente hasta el corte final. Puede desactivarse después.

---

## Paso a paso en el Dashboard de Render

### 1. Crear el Project

1. En Render Dashboard → **New** → **Project** → **Create a new project** → Nombre: `cobranza-isp`.
2. Región: **Ohio (US East)** (o la más cercana a tus usuarios).
3. Todos los servicios se crearán dentro de este Project.

### 2. Crear bases de datos PostgreSQL (6 instancias)

Para cada base de datos lógica, crea una instancia **Postgres** dentro del Project:

| Nombre Render | Database Name | User | Plan recomendado |
|---------------|---------------|------|------------------|
| `db-gateway` | `gateway` | `gateway_user` | Free (256 MB) / Starter ($6) |
| `db-auth` | `auth` | `auth_user` | Free / Starter |
| `db-clientes` | `clientes` | `clientes_user` | Free / Starter |
| `db-cobranza` | `cobranza_svc` | `cobranza_user` | Free / Starter |
| `db-notificaciones` | `notificaciones` | `notif_user` | Free / Starter |
| `db-monolito` | `cobranza` | `monolito_user` | Free / Starter |

**Configuración común**:
- **PostgreSQL Version**: 16 (o 18 si está disponible)
- **Region**: Ohio (US East) — misma que los servicios
- **High Availability**: Disabled (para dev/staging); Enable en producción
- **Storage**: 1 GB mínimo, **Storage Autoscaling**: Enabled
- **Datadog**: Opcional

> **Importante**: Render inyecta automáticamente `DATABASE_URL` (con credenciales) como variable de entorno en los servicios que **linkes** a la base de datos. Ver paso 5.

### 3. Crear RabbitMQ como Private Service (Docker)

Render no tiene RabbitMQ gestionado nativo. Desplégalo como **Private Service** usando Docker:

1. **New** → **Private Service** → **Docker** (en Language).
2. **Name**: `rabbitmq`
3. **Region**: Ohio (US East)
4. **Branch**: `main`
5. **Root Directory**: `.` (raíz del repo, o crea un `Dockerfile.rabbitmq` simple)
6. **Dockerfile Path**: `Dockerfile.rabbitmq` (ver abajo)
7. **Build Command**: (vacío, usa Dockerfile)
8. **Start Command**: (vacío, usa Dockerfile CMD)
9. **Compute**: $7/mes (0.5 CPU, 512 MB) — suficiente para cola ligera.

**Crea `Dockerfile.rabbitmq` en la raíz del repo**:
```dockerfile
# Dockerfile.rabbitmq
FROM rabbitmq:3.13-management-alpine
EXPOSE 5672 15672
CMD ["rabbitmq-server"]
```

> **Alternativa**: Usa **CloudAMQP** (add-on externo) o **Render Key Value (Redis)** si migras la mensajería a Redis. Esta guía asume RabbitMQ vía Docker.

### 4. Crear los 6 servicios de aplicación (Monorepo)

Para **cada** servicio (gateway, auth, clientes, cobranza, notificaciones, monolito):

#### A. Gateway Service (Público → Web Service)

1. **New** → **Web Service** → Conecta repo `JuanAldairRamirezMendez/cobranza-isp` → Branch `main`.
2. **Name**: `gateway-service`
3. **Language**: `Node`
4. **Region**: Ohio (US East)
5. **Root Directory**: `apps/gateway-service`
6. **Build Command**: `npm ci && npm run build`
7. **Start Command**: `npm run start:prod` (o `node dist/main.js`)
8. **Compute**: $7/mes (0.5 CPU, 512 MB) — ajusta según carga.
9. **Health Check Path**: `/health` (Settings → Health Check Path)

#### B. Auth, Clientes, Cobranza, Notificaciones, Monolito (Privados → Private Service)

Repite para cada uno, cambiando **Name**, **Root Directory** y **Start Command** según la tabla:

| Servicio | Root Directory | Start Command | Puerto |
|----------|----------------|---------------|--------|
| `auth-service` | `apps/auth-service` | `node dist/main.js` | 3002 |
| `clientes-service` | `apps/clientes-service` | `node dist/main.js` | 3003 |
| `cobranza-service` | `apps/cobranza-service` | `node dist/main.js` | 3005 |
| `notificaciones-service` | `apps/notificaciones-service` | `node dist/main.js` | 3001 |
| `monolito` | `apps/monolito` | `node dist/main.js` | 3000 |

**Configuración común para Private Services**:
- **Language**: `Node`
- **Region**: Ohio (US East)
- **Branch**: `main`
- **Build Command**: `npm ci && npm run build`
- **Compute**: $7/mes (0.5 CPU, 512 MB) cada uno
- **Health Check Path**: `/health` (Settings → Health Check Path)

> **Private Services no tienen puerto público**. Se comunican vía DNS interno: `<service-name>.render.com:<puerto>` (ej: `auth-service.render.com:3002`).

### 5. Linkear bases de datos a los servicios

Para cada servicio (excepto `gateway-service` y `rabbitmq`):

1. Entra al servicio → **Environment** → **Add from .env** → No (usamos variables individuales).
2. **Link Database**: Botón **Link** junto a la base de datos correspondiente (ej: link `db-auth` a `auth-service`).
3. Render inyecta `DATABASE_URL` automáticamente.
4. Verifica que la variable aparezca en **Environment Variables**.

### 6. Configurar Variables de Entorno (Por Servicio)

#### Variables Compartidas (Añadir en **cada** servicio)

| KEY | VALUE | Notas |
|-----|-------|-------|
| `NODE_ENV` | `production` | |
| `JWT_SECRET` | `<clave-segura-32-chars-minimo>` | Genera con `openssl rand -base64 32` |
| `JWT_EXPIRES_IN` | `1h` | |
| `INTERNO_TOKEN` | `<token-interno-compartido-32-chars>` | Genera seguro |
| `RABBITMQ_URL` | `amqp://guest:guest@rabbitmq.render.com:5672` | **DNS interno del servicio RabbitMQ** |

#### Variables Específicas por Servicio

| Servicio | Variables Adicionales |
|----------|----------------------|
| `gateway-service` | `PORT=3000`<br>`AUTH_SERVICE_URL=http://auth-service.render.com:3002`<br>`CLIENTES_SERVICE_URL=http://clientes-service.render.com:3003`<br>`COBRANZA_SERVICE_URL=http://cobranza-service.render.com:3005`<br>`NOTIFICACIONES_SERVICE_URL=http://notificaciones-service.render.com:3001` |
| `auth-service` | `PORT=3002`<br>`ADMIN_CORREO=<email>`<br>`ADMIN_PASSWORD=<password>`<br>`ADMIN_NOMBRE=<nombre>` |
| `clientes-service` | `PORT=3003` |
| `cobranza-service` | `PORT=3005` |
| `notificaciones-service` | `PORT=3001` |
| `monolito` | `PORT=3000` |

> **Importante**: En Render, los servicios privados se resuelven por `<service-name>.render.com` dentro del mismo Project/Región. No uses `localhost`.

### 7. Configurar Auto-Deploy y Build Filters

En **cada** servicio → **Settings** → **Build Filters**:

- **Included Paths**: `apps/<nombre-servicio>/**`, `packages/eventos/**`, `package.json`, `package-lock.json`
- **Ignored Paths**: `apps/<otros-servicios>/**`, `DEPLOY-*.md`, `README.md`, `AGENTS.md`

Esto evita rebuilds innecesarios cuando cambias solo un servicio.

**Auto-Deploy**: `On Commit` (por defecto). Render espera a que el build termine antes de hacer switch (zero-downtime en planes pagos).

### 8. Health Checks

En **cada** servicio → **Settings** → **Health Check Path**: `/health`

- Timeout: 30s (default)
- Render llama a `GET /health` antes de marcar el deploy como "Live".

---

## Orden de Despliegue Recomendado

1. **Crear Project** `cobranza-isp`.
2. **Crear 6 Postgres** (db-gateway, db-auth, db-clientes, db-cobranza, db-notificaciones, db-monolito).
3. **Crear RabbitMQ** (Private Service Docker).
4. **Crear 5 Private Services** (auth, clientes, cobranza, notificaciones, monolito) — en paralelo.
   - Linkear cada uno a su Postgres.
   - Configurar variables de entorno.
5. **Crear Gateway Service** (Web Service público) — último.
   - Linkear a `db-gateway`.
   - Configurar URLs de los 4 microservicios privados.
6. **Verificar**:
   - Logs de cada servicio: build exitoso, migraciones aplicadas (`prisma migrate deploy`), server listening.
   - Gateway público: `https://gateway-service.onrender.com/health` → `{"status":"ok"}`.
   - Comunicación interna: prueba `GET /auth/perfil` con token válido.
   - RabbitMQ: logs de `notificaciones-service` y `cobranza-service` muestran conexión exitosa.

---

## Verificación Post-Despliegue

| Check | Comando / URL |
|-------|---------------|
| Gateway Health | `curl https://gateway-service.onrender.com/health` |
| Auth Health | `curl -H "Authorization: Bearer <token>" https://gateway-service.onrender.com/auth/perfil` |
| Clientes Health | `curl -H "Authorization: Bearer <token>" https://gateway-service.onrender.com/planes` |
| Cobranza Health | `curl -H "Authorization: Bearer <token>" https://gateway-service.onrender.com/cobros` |
| Notificaciones | Revisar logs de `notificaciones-service` → "consumiendo RabbitMQ" |
| Logs Estructurados | En Logs de Render → ver JSON (pino) |

---

## Rollback y Troubleshooting

- **Rollback**: En **Deploys** → clic en deploy anterior → **Rollback to this deploy**.
- **Logs**: Pestaña **Logs** (tiempo real, JSON estructurado con pino).
- **Metrics**: CPU, RAM, Latencia, Requests (en planes pagos).
- **Variables sensibles**: Nunca en repo. Usa **Environment** en dashboard (encrypted at rest).
- **Migraciones**: El `start` command (`node dist/main.js`) ejecuta `prisma migrate deploy` vía script `prisma:migrate` en `package.json` de cada servicio.
- **RabbitMQ Management UI**: Si expusiste puerto 15672, accede via `https://rabbitmq.onrender.com:15672` (requiere Web Service, no Private). Para Private, usa port-forward SSH (planes pagos) o túnel local.

---

## Costos Estimados (Mensual, Ohio, Planes Pagos Mínimos)

| Recurso | Plan | Costo/mes |
|---------|------|-----------|
| 6 × Private Services | $7 c/u (0.5c-512mb) | $42 |
| 1 × Web Service (Gateway) | $7 (0.5c-512mb) | $7 |
| 1 × Private Service (RabbitMQ Docker) | $7 (0.5c-512mb) | $7 |
| 6 × Postgres | $6 c/u (0.1c-256mb) | $36 |
| **Total** | | **~$92/mes** |

> **Free Tier**: Postgres Free (expira 30 días), Web Service Free (se duerme tras 15 min inactividad), Private Services **no tienen free tier**. Para dev, usa Postgres Free y Web Service Free; Private Services requieren plan pago.

---

## Próximos Pasos (Post-M7)

- [ ] Configurar **Custom Domain** en Gateway (Settings → Custom Domains).
- [ ] Habilitar **High Availability** en Postgres críticos (producción).
- [ ] Configurar **Alertas** (Settings → Alerts) para CPU/RAM/Error rate.
- [ ] Añadir **CDN / Edge** (Cloudflare frente a Render) si tráfico alto.
- [ ] Desactivar `monolito` tras validar migración completa de FK.
- [ ] Documentar runbooks de incidencias comunes.
- [ ] Evaluar migración de RabbitMQ a **Render Key Value (Redis)** para coste/operatividad.