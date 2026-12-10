# Guía de Setup para Colega — Cobranza ISP (NetAndes Telecom)

> **Objetivo:** Que cualquier integrante del equipo pueda levantar el entorno **idéntico** al de desarrollo (microservicios + AWS Emulator + Panel visual) en **menos de 10 minutos**.

---

## 1. Prerrequisitos (Instalar una sola vez)

| Herramienta | Versión Mínima | Verificación |
|-------------|----------------|--------------|
| **Docker** | 24.x + Compose v2 | `docker compose version` |
| **Node.js** | 22.x (LTS) | `node --version` |
| **npm** | 10.x | `npm --version` |
| **Git** | 2.40+ | `git --version` |
| **jq** (opcional, para JSON bonito) | 1.6+ | `jq --version` |

> **Node 22** está fijado en `.nvmrc`. Si usas `nvm`: `nvm install && nvm use`.

---

## 2. Clonar y Preparar

```bash
# 1. Clonar el repo (rama dev es la base de trabajo)
git clone https://github.com/<tu-org>/cobranza-isp.git
cd cobranza-isp
git checkout dev

# 2. Copiar variables de entorno (valores por defecto para demo local)
cp .env.example .env
# ⚠️ NO edites .env salvo que quieras cambiar puertos/contraseñas.
# Los scripts de demo (levantar.sh, panel.sh) ya inyectan fallbacks seguros.

# 3. Instalar dependencias del monorepo (un solo lockfile en raíz)
npm ci
```

---

## 3. Levantar el Entorno Completo (Demo M8 con AWS Emulator)

Este comando hace **todo**: builda imágenes, levanta 9 contenedores, aprovisiona el emulador AWS (S3/SES/Secrets), ejecuta el flujo de negocio de prueba y deja el panel visual listo.

```bash
# Opción A: Todo en foreground (ver logs en vivo)
./scripts/demo-aws/levantar.sh

# Opción B: En background (recomendado para trabajar)
nohup ./scripts/demo-aws/levantar.sh > /tmp/demo-levantar.log 2>&1 &
tail -f /tmp/demo-levantar.log  # para seguir el progreso
```

**Qué hace `levantar.sh` por debajo:**
1. `docker compose --env-file .env -f docker-compose.yml -f infra/compose/docker-compose.demo.yml up -d --build`
2. Espera health checks de DB, RabbitMQ, Emulator, Gateway y microservicios.
3. Ejecuta `aprovisionar.mjs` → crea bucket S3, identidades SES, secreto Secrets Manager.
4. Ejecuta `flujo-demo.mjs` → crea plan, cliente, contrato, cobros, pago, recordatorios.
5. Ejecuta `verificar.mjs` → muestra evidencia final en consola.
6. Deja todo corriendo.

**Tiempo estimado:** 3–5 min la primera vez (build), ~30 s subidas siguientes (caché Docker).

---

## 4. Verificar que Todo Funciona

### 4.1 Panel Visual AWS (¡Nuevo en M8!)
```bash
./scripts/demo-aws/panel.sh
# Abre automáticamente: http://127.0.0.1:8090
```
Verás: estado de 8 contenedores (todo verde), bucket S3 con objetos, identidades SES verificadas, secreto, Gateway health. Auto-refresh cada 3 s.

### 4.2 Health Checks Rápidos
```bash
# Gateway (punto de entrada único; la demo usa 3100 si 3000 está ocupado)
curl -s http://127.0.0.1:3000/health | jq .

# Microservicios directos (solo en desarrollo nativo: en Docker no se publican al host)
curl -s http://127.0.0.1:3002/health | jq .  # auth
curl -s http://127.0.0.1:3001/health | jq .  # clientes
curl -s http://127.0.0.1:3005/health | jq .  # cobranza
curl -s http://127.0.0.1:3003/health | jq .  # notificaciones
```

### 4.3 RabbitMQ Management
Abre `http://127.0.0.1:15672` → usuario `guest` / clave `guest`.  
Verás colas: `contratos.events`, `cobranza.events`, `notificaciones.events` con mensajes procesados.

### 4.4 Login API y Flujo Completo (cURL)
```bash
# 1. Login → JWT
TOKEN=$(curl -s -X POST http://127.0.0.1:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"admin@netandes.pe","password":"DemoNetAndes_2026"}' | jq -r .access_token)

# 2. Ver contratos (vía Gateway)
curl -s http://127.0.0.1:3000/contratos -H "Authorization: Bearer $TOKEN" | jq .

# 3. Ver cobros generados
curl -s http://127.0.0.1:3000/cobros -H "Authorization: Bearer $TOKEN" | jq .

# 4. Ver recordatorios (notificaciones)
curl -s http://127.0.0.1:3000/recordatorios -H "Authorization: Bearer $TOKEN" | jq .

# 5. Evidencia en AWS Emulator
node scripts/demo-aws/verificar.mjs
```

---

## 5. Detener y Limpiar

```bash
# Detener sin borrar volúmenes (datos persisten)
./scripts/demo-aws/detener.sh

# Detener Y borrar volúmenes (reset total)
docker compose --env-file .env -f docker-compose.yml -f infra/compose/docker-compose.demo.yml down -v

# Solo panel (si lo dejaste en background)
pkill -f 'servidor.mjs'
```

---

## 6. Estructura del Proyecto (Monorepo npm)

```
cobranza-isp/
├── services/                 # Microservicios backend (NestJS)
│   ├── gateway-service/      # Puerto 3000 (entry point)
│   ├── auth-service/         # Puerto 3002 (usuarios, JWT, roles)
│   ├── clientes-service/     # Puerto 3001 (planes, clientes, contratos)
│   ├── cobranza-service/     # Puerto 3005 (cobros, pagos, recordatorios)
│   └── notificaciones-service/ # Puerto 3003 (email/S3/SES, consumer RabbitMQ)
├── apps/
│   └── web/                  # Frontend Vite/React (work in progress)
├── packages/                 # Librerías compartidas (@cobranza/*)
├── infra/
│   ├── compose/
│   │   └── docker-compose.demo.yml # Overlay: AWS Emulator + vars DEMO_AWS
│   └── docker/
│       ├── aws-emulator/      # Build del AWS Emulator (Docker)
│       └── init-db.sql        # Crea las 5 bases lógicas al inicializar
├── scripts/
│   └── demo-aws/             # Scripts de demo M8 (levantar, panel, verificar...)
├── docker-compose.yml        # Stack base (5 microservicios + DB + RabbitMQ)
├── .env.example              # Variables documentadas
├── .nvmrc                    # Node 22
├── package.json              # Workspaces + scripts raíz
└── docs/
    ├── URLS-Y-ACCESOS.md     # Este doc → todas las URLs
    └── GUIA-SETUP-COLEGA.md  # Este archivo
```

---

## 7. Comandos Útiles del Día a Día

| Acción | Comando |
|--------|---------|
| **Tests unitarios (por servicio)** | `npm run test:auth` / `test:clientes` / `test:cobranza` / `test:notificaciones` / `test:gateway` |
| **Tests e2e (requiere DB en 5435)** | `npm run test:e2e` |
| **Lint (ESLint + Prettier)** | `npm run lint:all` |
| **Build todos los workspaces** | `npm run build:all` |
| **Generar cliente Prisma (tras schema changes)** | `npm run prisma:generate` |
| **Migraciones en contenedor app** | `docker exec -it cobranza-isp-gateway-1 npx prisma migrate deploy` |
| **Logs de un servicio** | `docker logs -f cobranza-isp-<servicio>-1` |
| **Entrar a contenedor (shell)** | `docker exec -it cobranza-isp-<servicio>-1 sh` |
| **Ver puertos publicados** | `docker ps --format "table {{.Names}}\t{{.Ports}}"` |

---

## 8. Variables de Entorno Clave (`.env`)

| Variable | Default (demo) | Descripción |
|----------|----------------|-------------|
| `JWT_SECRET` | `demo_jwt_secret_para_emulador_de_32_caracteres` | Firma tokens (32+ chars) |
| `INTERNO_TOKEN` | `demo_interno_token_para_emulador_32_caracteres` | Auth servicio-a-servicio |
| `ADMIN_CORREO` | `admin@netandes.pe` | Seed admin |
| `ADMIN_PASSWORD` | `DemoNetAndes_2026` | Seed admin |
| `DEMO_AWS` | `true` | Activa integración AWS Emulator en notificaciones |
| `GATEWAY_PORT` | `3000` | Puerto host del gateway (usa 3100 si 3000 ocupado) |
| `COMPOSE_PROJECT_NAME` | `cobranza-isp` | Prefijo contenedores/redes/volúmenes |

> **No comitees `.env` real.** Solo `.env.example`. Los scripts de demo inyectan fallbacks seguros si faltan valores.

---

## 9. Problemas Comunes y Soluciones

| Error | Causa | Solución |
|-------|-------|----------|
| `port 3000 already in use` | Otro proceso en 3000 | El gateway usa 3100 automáticamente; o `lsof -ti:3000 | xargs kill` |
| `ECONNREFUSED` al health check | Contenedor no listo | `docker ps` → esperar `healthy`; `docker logs` para ver error |
| `prisma: command not found` | Dependencias no instaladas | `npm ci` en raíz |
| `Certificado AWS Emulator no confiable` | CA autofirmado | Scripts y panel configuran `NODE_EXTRA_CA_CERTS` y `AWS_CA_BUNDLE` automáticamente |
| `jq: not found` | Falta jq | `sudo apt-get install jq` / `brew install jq` |
| Panel 8090 no carga | Proceso no arrancó | `./scripts/demo-aws/panel.sh` en foreground para ver logs |

---

## 10. Flujo de Trabajo en Equipo (Git)

```bash
# 1. Siempre partir de dev
git checkout dev && git pull origin dev

# 2. Crear rama de trabajo
git checkout -b feature/mi-tarea   # o fix/, bug/, chore/

# 3. Trabajar, testear, commitear (Conventional Commits)
git add .
git commit -m "feat(cobranza): agregar endpoint de reporte mensual"

# 4. Push y PR hacia dev
git push origin feature/mi-tarea
# Abrir PR en GitHub → revisión → merge a dev

# 5. dev → main solo via release tags (CI/CD)
```

**Regla de oro:** `main` solo recibe merges de `dev` vía PR aprobado. Nunca commit directo a `main`.

---

## 11. Documentación Adicional

| Archivo | Qué Contiene |
|---------|--------------|
| `README.md` | Visión general, arquitectura, badges, quickstart |
| `docs/URLS-Y-ACCESOS.md` | **Todas las URLs, puertos, credenciales, cURL de prueba** |
| `docs/deploy/aws-demo.md` | Detalle técnico de la demo M8 (emulador, limitaciones, troubleshooting) |
| `docs/deploy/railway.md` | Despliegue en Railway (un servicio por app, 5 DB lógicas) |
| `docs/planning/plan-rev2.md` | Arquitectura microservicios (fases M0–M8) |
| `AGENTS.md` | Reglas de ingeniería y convenciones del proyecto |

---

## 12. Contacto / Soporte Interno

- **Arquitectura / Decisiones técnicas:** Revisar `docs/planning/plan-rev2.md` y `AGENTS.md`
- **CI/CD / Railway:** Ver `.github/workflows/` y `docs/deploy/railway.md`
- **AWS Emulator / Demo M8:** Ver `docs/deploy/aws-demo.md` y `scripts/demo-aws/`
- **Issues / Bugs:** Abrir issue en GitHub con label `bug` + logs + pasos para reproducir

---

> **¡Listo!** Con esta guía cualquier integrante clona, ejecuta `./scripts/demo-aws/levantar.sh`, abre `http://127.0.0.1:8090` y tiene el entorno **idéntico** al tuyo en minutos.