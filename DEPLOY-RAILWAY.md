# Despliegue en Railway — Guía completa (Fase M7)

> Arquitectura: **monorepo npm** con 6 servicios NestJS + 1 broker RabbitMQ + PostgreSQL.
> En Railway cada aplicación se despliega como **un servicio independiente** y se comunican por la **red privada** del proyecto.
> Solo `gateway-service` queda expuesto a Internet.

---

## 1. Mapa de servicios

| Servicio Railway | Aplicación | Dockerfile | Puerto interno | Base de datos | Expuesto |
|------------------|------------|------------|----------------|---------------|----------|
| `gateway-service` | Gateway (punto de entrada) | `apps/gateway-service/Dockerfile` | `3000` | — (su schema Prisma no se usa) | **Sí** |
| `auth-service` | Usuarios, login y roles | `apps/auth-service/Dockerfile` | `3002` | `auth` | No |
| `clientes-service` | Planes, clientes y contratos | `apps/clientes-service/Dockerfile` | `3003` | `clientes` | No |
| `cobranza-service` | Cobros, pagos y recordatorios | `apps/cobranza-service/Dockerfile` | `3005` | `cobranza_svc` | No |
| `notificaciones-service` | Consumidor RabbitMQ + recordatorios | `apps/notificaciones-service/Dockerfile` | `3001` | `notificaciones` | No |
| `monolito` | Legacy (FK de Pago/Auditoría) | `apps/monolito/Dockerfile` | `3000` | `cobranza` | No |
| `rabbitmq` | Broker de eventos | imagen oficial | `5672` | — | No |
| `Postgres` | 5 bases lógicas | plugin de Railway | `5432` | ver abajo | No |

**Bases lógicas** (una instancia Postgres, 5 bases): `auth`, `clientes`, `cobranza_svc`, `notificaciones`, `cobranza`.

> `gateway-service` **no necesita base de datos**: su `/health` es estático y su código no importa Prisma. Su `prisma/schema.prisma` queda solo como referencia histórica.

---

## 2. Punto clave del monorepo (léelo antes de crear servicios)

Los Dockerfiles del repositorio están escritos para que el **contexto de build sea la raíz del monorepo** (hacen `COPY package.json package-lock.json ./`, `COPY apps/.../package.json ...`, `RUN npm ci`).

Por eso, en Railway:

- **Root Directory: déjalo VACÍO** (raíz del repo) en **todos** los servicios.
- Elige **Builder: Dockerfile** y define **Dockerfile Path** por servicio:
  - `apps/gateway-service/Dockerfile`
  - `apps/auth-service/Dockerfile`
  - `apps/clientes-service/Dockerfile`
  - `apps/cobranza-service/Dockerfile`
  - `apps/notificaciones-service/Dockerfile`
  - `apps/monolito/Dockerfile`

> ⚠️ Si pones `Root Directory = apps/auth-service`, el `COPY package.json` fallará porque el lockfile y los `package.json` de los workspaces viven en la raíz.
> El `Dockerfile Path` sí es relativo a la raíz del repositorio.

No necesitas `Build Command` ni `Start Command` personalizados: los Dockerfiles ya ejecutan `npm ci`, el build del workspace, `prisma generate` cuando corresponde y arrancan con `node dist/main.js` (los servicios con DB aplican `prisma migrate deploy` en el `CMD`).

---

## 3. Crear el proyecto

1. Railway → **New Project** → **Deploy from GitHub repo**.
2. Selecciona `JuanAldairRamirezMendez/cobranza-isp` y la rama **`main`**.
3. Railway creará un primer servicio; puedes renombrarlo o eliminarlo y crear los servicios uno por uno.
4. Región recomendada: la más cercana a tus usuarios (p. ej. **US West** o **EU West**). Todos los servicios y la base deben estar en **la misma región** para usar la red privada.

### 3.1 Servicio de ejemplo (repetible)

Para **cada** servicio de la tabla:

1. **New** → **GitHub Repo** → mismo repositorio → rama `main`.
2. **Settings → Source**
   - **Root Directory**: *vacío*
   - **Branch**: `main`
3. **Settings → Build**
   - **Builder**: `Dockerfile`
   - **Dockerfile Path**: el de la tabla (ej. `apps/auth-service/Dockerfile`)
   - **Watch Paths** (opcional, recomendado): ver §7
4. **Settings → Deploy**
   - **Healthcheck Path**: `/health` (notificaciones: `/notificaciones`)
5. **Settings → Networking**
   - Solo `gateway-service`: **Public Networking → Generate Domain** y **Target Port = 3000**.
   - Los demás: **no** generes dominio público (usan la red privada).

---

## 4. PostgreSQL (una instancia, 5 bases lógicas)

1. **New** → **Database** → **PostgreSQL**.
2. Nómbralo `Postgres` (ese nombre se usa en las referencias de variables).
3. Región: la misma del resto.
4. Cuando esté listo, crea las 5 bases lógicas. Con Railway CLI:

```bash
# Instala y autentica la CLI si aún no la tienes
npm i -g @railway/cli
railway login
railway link        # selecciona el proyecto

# Abre psql contra la instancia Postgres
railway connect Postgres
```

Dentro de `psql`:

```sql
CREATE DATABASE auth;
CREATE DATABASE clientes;
CREATE DATABASE cobranza_svc;
CREATE DATABASE notificaciones;
CREATE DATABASE cobranza;
\q
```

> La base por defecto del plugin suele llamarse `railway`; no la uses para la aplicación.

### Alternativa: 6 plugins Postgres independientes

Si prefieres no crear bases manualmente, crea **5 instancias Postgres** (`Postgres-Auth`, `Postgres-Clientes`, …) y linkea cada una a su servicio. Railway inyectará `DATABASE_URL` automáticamente. Es más simple, pero consume más recursos/costo.

---

## 5. RabbitMQ

Railway no ofrece RabbitMQ gestionado; se despliega como servicio con la imagen oficial.

1. **New** → **Docker Image** → `rabbitmq:3.13-management-alpine`.
2. Nómbralo `rabbitmq` (el DNS privado será `rabbitmq.railway.internal`).
3. **Variables** del servicio:
   ```
   RABBITMQ_DEFAULT_USER=cobranza
   RABBITMQ_DEFAULT_PASS=<password-largo-y-seguro>
   ```
4. **Settings → Volumes** → añade un volumen montado en `/var/lib/rabbitmq` (persistencia de colas).
5. **No** generes dominio público. El acceso es solo por la red privada en `rabbitmq.railway.internal:5672`.
6. (Opcional) Para la consola de administración, crea un **TCP Proxy** al puerto `15672`; no es necesario para producción.

> Despliega RabbitMQ **antes** que `clientes-service`, `cobranza-service` y `notificaciones-service`: `notificaciones-service` falla al arrancar si no encuentra el broker.

---

## 6. Variables de entorno

Railway permite referenciar variables de otro servicio con la sintaxis `${{NombreServicio.VARIABLE}}`.

### 6.1 Variables compartidas (poner en cada servicio que aplique)

| Variable | Valor | Servicios |
|----------|-------|-----------|
| `NODE_ENV` | `production` | todos |
| `JWT_SECRET` | ≥ 32 caracteres (`openssl rand -base64 32`) | gateway, auth, clientes, cobranza, monolito |
| `JWT_EXPIRES_IN` | `1h` | gateway, auth, clientes, cobranza, monolito |
| `INTERNO_TOKEN` | ≥ 32 caracteres (`openssl rand -base64 32`) | gateway, clientes, cobranza, monolito |
| `RABBITMQ_URL` | `amqp://cobranza:<password>@rabbitmq.railway.internal:5672` | clientes, cobranza, notificaciones, monolito |
| `DATABASE_URL` | ver §6.3 | auth, clientes, cobranza, notificaciones, monolito |

> No commitees estos valores. Usa **Variables** del dashboard (cifradas en reposo) o **Shared Variables** del proyecto.

### 6.2 Variables por servicio

#### `gateway-service`
```
PORT=3000
AUTH_SERVICE_URL=http://auth-service.railway.internal:3002
CLIENTES_SERVICE_URL=http://clientes-service.railway.internal:3003
COBRANZA_SERVICE_URL=http://cobranza-service.railway.internal:3005
NOTIFICACIONES_SERVICE_URL=http://notificaciones-service.railway.internal:3001
JWT_SECRET=...
JWT_EXPIRES_IN=1h
INTERNO_TOKEN=...
```

#### `auth-service`
```
PORT=3002
DATABASE_URL=postgresql://${{Postgres.PGUSER}}:${{Postgres.PGPASSWORD}}@${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/auth
JWT_SECRET=...
JWT_EXPIRES_IN=1h
ADMIN_NOMBRE=Administrador
ADMIN_CORREO=admin@ejemplo.pe
ADMIN_PASSWORD=<password-inicial-seguro>
```

#### `clientes-service`
```
PORT=3003
DATABASE_URL=postgresql://${{Postgres.PGUSER}}:${{Postgres.PGPASSWORD}}@${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/clientes
JWT_SECRET=...
JWT_EXPIRES_IN=1h
INTERNO_TOKEN=...
RABBITMQ_URL=amqp://cobranza:<password>@rabbitmq.railway.internal:5672
```

#### `cobranza-service`
```
PORT=3005
DATABASE_URL=postgresql://${{Postgres.PGUSER}}:${{Postgres.PGPASSWORD}}@${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/cobranza_svc
JWT_SECRET=...
JWT_EXPIRES_IN=1h
INTERNO_TOKEN=...
CLIENTES_SERVICE_URL=http://clientes-service.railway.internal:3003
RABBITMQ_URL=amqp://cobranza:<password>@rabbitmq.railway.internal:5672
```

#### `notificaciones-service`
```
PORT=3001
DATABASE_URL=postgresql://${{Postgres.PGUSER}}:${{Postgres.PGPASSWORD}}@${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/notificaciones
RABBITMQ_URL=amqp://cobranza:<password>@rabbitmq.railway.internal:5672
```

#### `monolito` (legacy)
```
PORT=3000
DATABASE_URL=postgresql://${{Postgres.PGUSER}}:${{Postgres.PGPASSWORD}}@${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/cobranza
JWT_SECRET=...
JWT_EXPIRES_IN=1h
INTERNO_TOKEN=...
AUTH_SERVICE_URL=http://auth-service.railway.internal:3002
CLIENTES_SERVICE_URL=http://clientes-service.railway.internal:3003
COBRANZA_SERVICE_URL=http://cobranza-service.railway.internal:3005
NOTIFICACIONES_SERVICE_URL=http://notificaciones-service.railway.internal:3001
RABBITMQ_URL=amqp://cobranza:<password>@rabbitmq.railway.internal:5672
```

### 6.3 Sobre `DATABASE_URL`

Con **una sola instancia Postgres**, las referencias `${{Postgres.PGHOST}}`, `${{Postgres.PGPORT}}`, `${{Postgres.PGUSER}}` y `${{Postgres.PGPASSWORD}}` las resuelve Railway. Solo cambia el nombre de la base al final (`/auth`, `/clientes`, …).

Si usas **plugins separados**, usa directamente:
```
DATABASE_URL=${{Postgres-Auth.DATABASE_URL}}
```
(o el nombre que le hayas dado a cada plugin).

---

## 7. Watch Paths (evitar rebuilds innecesarios)

Como el contexto de build es la raíz, cualquier commit podría redeployar los 6 servicios. Configura en **Settings → Build → Watch Paths** (patrones estilo gitignore) algo como:

| Servicio | Included Paths |
|----------|----------------|
| `gateway-service` | `apps/gateway-service/**`, `package.json`, `package-lock.json`, `scripts/**` |
| `auth-service` | `apps/auth-service/**`, `package.json`, `package-lock.json`, `scripts/**` |
| `clientes-service` | `apps/clientes-service/**`, `packages/eventos/**`, `package.json`, `package-lock.json`, `scripts/**` |
| `cobranza-service` | `apps/cobranza-service/**`, `packages/eventos/**`, `package.json`, `package-lock.json`, `scripts/**` |
| `notificaciones-service` | `apps/notificaciones-service/**`, `packages/eventos/**`, `package.json`, `package-lock.json`, `scripts/**` |
| `monolito` | `apps/monolito/**`, `packages/eventos/**`, `package.json`, `package-lock.json`, `scripts/**` |

Añade también `apps/<servicio>/**` de los demás a **Ignored Paths** si Railway lo solicita.

---

## 8. Auto-deploy y CI

En cada servicio: **Settings → Deploy → Auto deploys**:

- **Branch**: `main`.
- **Wait for CI**: activado. Railway esperará a que GitHub Actions termine en verde antes de desplegar. Requiere aceptar los permisos de la GitHub App de Railway.
- Cambios en ramas `dev`/`feature/**` no despliegan producción automáticamente.

Flujo recomendado: trabajar en `dev` → PR a `main` → CI verde → Railway despliega.

---

## 9. Orden de despliegue

1. `Postgres` (crear y luego las 5 bases lógicas).
2. `rabbitmq` (con volumen).
3. `auth-service` y `clientes-service` (pueden ir en paralelo).
4. `cobranza-service`, `notificaciones-service`, `monolito`.
5. `gateway-service` (último; depende de las URLs privadas de los demás).

Cada servicio con DB aplica sus migraciones al arrancar (`prisma migrate deploy` en el `CMD` del Dockerfile). No escales a más de 1 réplica durante el primer deploy para evitar migraciones concurrentes.

---

## 10. Verificación

### 10.1 Salud del gateway (público)

```bash
curl -s https://<tu-dominio>.up.railway.app/health
# {"status":"ok","service":"gateway"}
```

### 10.2 Login a través del gateway

```bash
curl -s -X POST https://<tu-dominio>.up.railway.app/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"correo":"admin@ejemplo.pe","contrasena":"<ADMIN_PASSWORD>"}'
```

Debe devolver un `accessToken`. Úsalo para:

```bash
curl -s https://<tu-dominio>.up.railway.app/planes \
  -H "Authorization: Bearer <accessToken>"
```

### 10.3 Red privada

En los logs de cada servicio deben aparecer las líneas de arranque:
- `auth-service`: migraciones aplicadas + escuchando en 3002.
- `clientes-service`: escuchando en 3003.
- `cobranza-service`: `cobranza-service escuchando en el puerto 3005`.
- `notificaciones-service`: `Notificaciones Service escuchando en puerto 3001 y consumiendo RabbitMQ`.
- `gateway-service`: `API Gateway ejecutándose en puerto 3000`.

Los logs son **JSON estructurados (pino)** en producción.

---

## 11. Rollback y troubleshooting

| Síntoma | Causa probable | Solución |
|---------|----------------|----------|
| Build falla con `prisma: not found` | Se usó Root Directory por app o un build command sin `npm ci` de la raíz | Root Directory vacío + Dockerfile Path correcto |
| Build falla con `COPY ... not found` | Root Directory distinto de la raíz | Déjalo vacío |
| Healthcheck falla | `PORT` no coincide con el puerto que escucha la app | Define `PORT` explícito (tabla §1) y revisa el Target Port |
| Gateway responde 502 | URL privada mal escrita (nombre/puerto) | Verifica `<servicio>.railway.internal:<puerto>` |
| `notificaciones-service` reinicia en bucle | RabbitMQ no está listo | Despliega RabbitMQ primero; revisa `RABBITMQ_URL` |
| Migración falla | La base lógica no existe | Créala (§4) antes del deploy |
| `JWT_SECRET`/`INTERNO_TOKEN` error al arrancar | Falta la variable o mide < 32 caracteres | Configúrala en el servicio |

**Rollback**: **Deployments** → elige un deploy anterior → **Redeploy**.

---

## 12. Costos aproximados

Railway cobra por uso (CPU/RAM) además del plan. Referencia con plan Hobby (~$5/mes de crédito):

- 6 servicios Node pequeños + RabbitMQ + Postgres: el consumo depende del tráfico.
- Para el caso de estudio (bajo tráfico) suele bastar el crédito del plan; monitorea **Usage** en el dashboard.
- Alternativa de ahorro: detener `monolito` cuando ya no se necesite y escalar solo el gateway.

---

## 13. Checklist final

- [ ] Proyecto creado con la rama `main`.
- [ ] 5 bases lógicas creadas en `Postgres`.
- [ ] `rabbitmq` desplegado con volumen y variables.
- [ ] 6 servicios creados con **Root Directory vacío** y **Dockerfile Path** correcto.
- [ ] Variables de entorno completas por servicio (§6).
- [ ] `gateway-service` con dominio público y Target Port `3000`.
- [ ] Healthchecks configurados (`/health`; notificaciones `/notificaciones`).
- [ ] Watch Paths configurados.
- [ ] Auto-deploy con **Wait for CI**.
- [ ] `/health` del gateway responde `200`.
- [ ] Login y una ruta protegida funcionan vía gateway.
- [ ] Logs de `notificaciones-service` muestran consumo de RabbitMQ.
- [ ] `npm audit` revisado en CI (no bloqueante).
