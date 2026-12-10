# Cobranza ISP — NetAndes Telecom

[![Node.js](https://img.shields.io/badge/Node.js-22.x-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7.10-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![RabbitMQ](https://img.shields.io/badge/RabbitMQ-3.13-FF6600?logo=rabbitmq&logoColor=white)](https://www.rabbitmq.com/)
[![Docker](https://img.shields.io/badge/Docker-24+-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](#licencia)

> **Sistema de cobranza para ISP** que reemplaza planillas Excel por una arquitectura de microservicios moderna, con demo local usando **AWS Emulator** (S3, SESv2, Secrets Manager) y panel visual estilo AWS Console.

---

## 📋 Tabla de Contenidos

- [Arquitectura](#-arquitectura)
- [Quickstart (Demo M8)](#-quickstart-demo-m8-con-aws-emulator)
- [Panel Visual AWS](#-panel-visual-aws-nuevo-en-m8)
- [URLs y Accesos](#-urls-y-accesos)
- [Desarrollo Local](#-desarrollo-local)
- [Testing](#-testing)
- [Despliegue en Railway](#-despliegue-en-railway)
- [Estructura del Monorepo](#-estructura-del-monorepo)
- [Scripts de Demo](#-scripts-de-demo-m8)
- [Variables de Entorno](#-variables-de-entorno-clave)
- [Troubleshooting](#-troubleshooting-rápido)
- [Flujo de Trabajo Git](#-flujo-de-trabajo-git)
- [Licencia](#licencia)

---

## 🏗 Arquitectura

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           API Gateway (puerto 3100)                         │
│                    JWT Stateless + Routing + Health Check                   │
└─────────────────────────────────┬───────────────────────────────────────────┘
                                  │
        ┌─────────────────────────┼─────────────────────────┐
        ▼                         ▼                         ▼
┌───────────────┐         ┌───────────────┐         ┌───────────────┐
│  Auth Svc     │         │ Clientes Svc  │         │ Cobranza Svc  │
│  :3004        │         │ :3005         │         │ :3006         │
│  (auth DB)    │         │ (clientes DB) │         │ (cobranza_svc)│
└───────┬───────┘         └───────┬───────┘         └───────┬───────┘
        │                         │                         │
        └─────────────────────────┼─────────────────────────┘
                                  ▼
                    ┌───────────────────────────┐
                    │     RabbitMQ (Broker)     │
                    │  Events: ContratoActivado │
                    │           PagoRegistrado  │
                    └───────────────┬───────────┘
                                    ▼
                    ┌───────────────────────────┐
                    │   Notificaciones Svc      │
                    │   :3003                   │
                    │   AWS Emulator (S3/SES/   │
                    │   Secrets Manager)        │
                    └───────────────────────────┘
```

**6 Microservicios** + **PostgreSQL 16** (5 bases lógicas) + **RabbitMQ** + **AWS Emulator** (solo demo).

| Servicio | Puerto | Base Lógica | Responsabilidad |
|----------|--------|-------------|-----------------|
| `gateway-service` | 3100 | `gateway` | Entry point, JWT guard, routing |
| `auth-service` | 3004 | `auth` | Usuarios, login, roles, JWT |
| `clientes-service` | 3005 | `clientes` | Planes, clientes, contratos |
| `cobranza-service` | 3006 | `cobranza_svc` | Cobros, pagos, recordatorios |
| `notificaciones-service` | 3003 | `notificaciones` | Email (SESv2), S3, consumidor RabbitMQ |
| `monolito` (legacy) | — | `cobranza` | Proxy temporal (desactivado en M8) |

---

## 🚀 Quickstart (Demo M8 con AWS Emulator)

> **Todo en un comando:** levanta 9 contenedores, aprovisiona AWS local, ejecuta flujo completo y abre panel visual.

```bash
# 1. Clonar y entrar
git clone https://github.com/<tu-org>/cobranza-isp.git
cd cobranza-isp
git checkout dev

# 2. Variables de entorno (valores demo seguros)
cp .env.example .env

# 3. Levantar TODO (build + demo + panel)
./scripts/demo-aws/levantar.sh
# O en background:
nohup ./scripts/demo-aws/levantar.sh > /tmp/demo.log 2>&1 &

# 4. Abrir panel visual (¡nuevo en M8!)
./scripts/demo-aws/panel.sh
# → http://127.0.0.1:8090
```

**Lo que hace `levantar.sh`:**
1. `docker compose -f docker-compose.yml -f infra/compose/docker-compose.demo.yml up -d --build`
2. Espera health checks (DB, RabbitMQ, Emulator, Gateway, 4 microservicios)
3. `aprovisionar.mjs` → Crea bucket S3, identidades SES, secreto Secrets Manager
4. `flujo-demo.mjs` → Plan → Cliente → Contrato → Cobros → Pago → Recordatorios
5. `verificar.mjs` → Muestra evidencia en consola

---

## 🖥 Panel Visual AWS (Nuevo en M8)

**Interfaz web estilo AWS Management Console** para demostrar al profesor sin terminal.

| URL | Qué Ves |
|-----|---------|
| `http://127.0.0.1:8090` | **8 servicios Docker** (todo verde), **S3** bucket `netandes-comprobantes` con objetos `pago-*.json` y `recordatorio-*.json`, **SES** identidades verificadas, **Secrets Manager** secreto `cobranza/demo/aws`, **Gateway health** |

```bash
# Arrancar panel (foreground, Ctrl+C para parar)
./scripts/demo-aws/panel.sh

# O en background
nohup ./scripts/demo-aws/panel.sh > /tmp/panel.log 2>&1 &
```

**Características:**
- ✅ Auto-refresh cada 3 segundos
- ✅ Badges de estado estilo AWS (verde/amarillo/rojo)
- ✅ Tablas responsive con hover
- ✅ JSON viewer con syntax highlighting
- ✅ Firma SigV4 automática del lado servidor (el navegador no necesita credenciales AWS)

---

## 🔗 URLs y Accesos

| Componente | URL | Credenciales / Notas |
|------------|-----|---------------------|
| **Panel Visual AWS** | `http://127.0.0.1:8090` | Sin auth, solo localhost |
| **API Gateway** | `http://127.0.0.1:3100` | Entry point único |
| **Gateway Health** | `http://127.0.0.1:3100/health` | `{"status":"ok","service":"gateway"}` |
| **RabbitMQ Management** | `http://127.0.0.1:15672` | `guest` / `guest` |
| **Auth Service** | `http://127.0.0.1:3004/health` | Directo (debug) |
| **Clientes Service** | `http://127.0.0.1:3005/health` | Directo (debug) |
| **Cobranza Service** | `http://127.0.0.1:3006/health` | Directo (debug) |
| **Notificaciones Service** | `http://127.0.0.1:3003/health` | Directo (debug) |
| **AWS Emulator API** | `https://127.0.0.1:9297` | Requiere SigV4 (usa panel o scripts) |
| **PostgreSQL** | `127.0.0.1:5433` | `postgres` / `postgres` (5 DB lógicas) |

> **Ver documento completo:** [`docs/URLS-Y-ACCESOS.md`](docs/URLS-Y-ACCESOS.md) — todas las URLs, cURL de prueba, puertos, credenciales y troubleshooting.

---

## 💻 Desarrollo Local

```bash
# Instalar dependencias (monorepo npm, un solo lockfile en raíz)
npm ci

# Desarrollo con Docker (recomendado, parity con prod)
docker compose -f docker-compose.yml -f infra/compose/docker-compose.demo.yml up -d

# Desarrollo sin Docker (requiere Postgres 16 y RabbitMQ locales)
npm run start:dev           # monolito (legacy proxy) en :3000
npm run start:dev:auth      # auth-service en :3002
npm run start:dev:clientes  # clientes-service en :3001
npm run start:dev:cobranza  # cobranza-service en :3005
npm run start:dev:notif     # notificaciones-service en :3003
npm run start:dev:gateway   # gateway-service en :3000
```

---

## 🧪 Testing

```bash
# Lint + Format (ESLint + Prettier)
npm run lint:all

# Build todos los workspaces
npm run build:all

# Tests unitarios (Vitest)
npm run test:unit           # todos
npm run test:auth
npm run test:clientes
npm run test:cobranza
npm run test:notificaciones
npm run test:gateway

# Tests e2e (requieren DB migrada en puerto 5435)
npm run test:e2e            # monolito
npm run test:e2e:auth
npm run test:e2e:clientes
npm run test:e2e:cobranza
npm run test:e2e:gateway
```

> Los e2e usan bases aisladas (`*_e2e`). Ver `README.md` sección "Pruebas y base de datos" para migración manual.

---

## ☁️ Despliegue en Railway

**6 servicios + RabbitMQ + PostgreSQL** (5 bases lógicas). Cada servicio tiene su `Dockerfile` con contexto raíz.

| Servicio | Dockerfile | Healthcheck | Puerto Interno |
|----------|------------|-------------|----------------|
| `gateway` | `services/gateway-service/Dockerfile` | `/health` | 3000 |
| `auth` | `services/auth-service/Dockerfile` | `/health` | 3000 (fijo 3002 en compose) |
| `clientes` | `services/clientes-service/Dockerfile` | `/health` | 3000 (fijo 3001) |
| `cobranza` | `services/cobranza-service/Dockerfile` | `/health` | 3000 (fijo 3005) |
| `notificaciones` | `services/notificaciones-service/Dockerfile` | `/notificaciones` | 3000 (fijo 3003) |

**Config clave en Railway:**
- **Builder:** Dockerfile (contexto raíz del repo)
- **Healthcheck Path:** según tabla
- **Variables:** ver `.env.example` + [`docs/deploy/railway.md`](docs/deploy/railway.md)
- **Dominio público:** solo en `gateway`; resto internos
- **Réplicas:** 1 (cron jobs y consumidores no son multi-réplica)

> **Ver guía completa:** [`docs/deploy/railway.md`](docs/deploy/railway.md)

---

## 📁 Estructura del Monorepo

```
cobranza-isp/
├── services/                 # Microservicios backend (NestJS)
│   ├── gateway-service/       # Entry point, JWT, routing
│   ├── auth-service/          # Users, login, roles, JWT
│   ├── clientes-service/      # Plans, clients, contracts
│   ├── cobranza-service/      # Charges, payments, reminders
│   └── notificaciones-service/ # Email/S3/SES, RabbitMQ consumer
├── apps/
│   └── web/                   # Frontend Vite/React (work in progress)
├── packages/                  # Shared libs (@cobranza/*)
├── infra/
│   ├── compose/
│   │   └── docker-compose.demo.yml # Overlay: AWS Emulator + DEMO_AWS
│   └── docker/
│       ├── aws-emulator/      # Build AWS Emulator (Docker)
│       └── init-db.sql        # Crea las 5 bases lógicas al inicializar
├── scripts/
│   └── demo-aws/             # M8 Demo: levantar, panel, verificar...
├── docker-compose.yml        # Base stack (5 svc + DB + RabbitMQ)
├── .env.example              # Documented env vars
├── .nvmrc                    # Node 22
├── package.json              # Workspaces + root scripts
└── docs/
    ├── README.md             # Índice de documentación
    ├── URLS-Y-ACCESOS.md     # All URLs, ports, cURL, credentials
    ├── GUIA-SETUP-COLEGA.md  # Setup guide for team members
    ├── build-log.md          # Historial y decisiones de build
    ├── deploy/
    │   ├── railway.md        # Railway deployment guide
    │   └── aws-demo.md       # M8 Demo technical details
    └── planning/
        └── plan-rev2.md      # Microservices architecture (M0-M8)
```

---

## 🛠 Scripts de Demo (M8)

| Script | Propósito |
|--------|-----------|
| `./scripts/demo-aws/levantar.sh` | **Todo-en-uno**: build + up + aprovisionar + flujo + verificar |
| `./scripts/demo-aws/detener.sh` | Para stack sin borrar volúmenes |
| `./scripts/demo-aws/panel.sh` | **Panel visual** en `http://127.0.0.1:8090` |
| `./scripts/demo-aws/aprovisionar.mjs` | Crea bucket S3, identidades SES, secreto |
| `./scripts/demo-aws/flujo-demo.mjs` | Flujo: plan → cliente → contrato → cobros → pago → recordatorios |
| `./scripts/demo-aws/verificar.mjs` | Lista evidencia: S3 objects, SES identities, Secrets Manager |

---

## ⚙️ Variables de Entorno Clave

| Variable | Default (Demo) | Descripción |
|----------|----------------|-------------|
| `JWT_SECRET` | `demo_jwt_secret_para_emulador_de_32_caracteres` | Firma tokens (≥32 chars) |
| `INTERNO_TOKEN` | `demo_interno_token_para_emulador_32_caracteres` | Auth servicio-a-servicio |
| `ADMIN_CORREO` | `admin@netandes.pe` | Seed admin |
| `ADMIN_PASSWORD` | `DemoNetAndes_2026` | Seed admin |
| `DEMO_AWS` | `true` | Activa AWS Emulator en notificaciones |
| `GATEWAY_PORT` | `3000` | Puerto host (usa 3100 si 3000 ocupado) |
| `COMPOSE_PROJECT_NAME` | `cobranza-isp` | Prefijo contenedores/redes/volúmenes |

> **No comitees `.env` real.** Solo `.env.example`. Los scripts inyectan fallbacks seguros.

---

## 🔧 Troubleshooting Rápido

| Síntoma | Solución |
|---------|----------|
| Puerto 3000/3100 ocupado | Gateway usa 3100 auto; `lsof -ti:3000 \| xargs kill` |
| `ECONNREFUSED` health check | `docker ps` → esperar `healthy`; `docker logs <svc>` |
| `prisma: not found` | `npm ci` en raíz |
| Certificado AWS no confiable | Scripts/panel configuran `NODE_EXTRA_CA_CERTS` auto |
| Panel 8090 no carga | `./scripts/demo-aws/panel.sh` en foreground para ver logs |
| RabbitMQ UI no abre | Verificar puerto 15672 en `docker ps` |

---

## 🌿 Flujo de Trabajo Git

```bash
# 1. Base siempre dev
git checkout dev && git pull origin dev

# 2. Rama de trabajo (Conventional Commits)
git checkout -b feature/mi-tarea   # fix/, bug/, chore/

# 3. Trabajar → Test → Commit
git add .
git commit -m "feat(cobranza): agregar reporte mensual"

# 4. Push + PR → dev
git push origin feature/mi-tarea
# PR en GitHub → review → merge a dev

# 5. dev → main solo via release tags (CI/CD)
```

**Reglas:** `main` protegido, merges solo desde `dev` vía PR aprobado. Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`.

---

## 📚 Documentación Relacionada

| Archivo | Descripción |
|---------|-------------|
| [`docs/URLS-Y-ACCESOS.md`](docs/URLS-Y-ACCESOS.md) | **Todas las URLs, puertos, credenciales, cURL de prueba** |
| [`docs/GUIA-SETUP-COLEGA.md`](docs/GUIA-SETUP-COLEGA.md) | **Setup paso a paso para nuevos integrantes** |
| [`docs/deploy/aws-demo.md`](docs/deploy/aws-demo.md) | Detalle técnico M8: emulador, limitaciones, troubleshooting |
| [`docs/deploy/railway.md`](docs/deploy/railway.md) | Despliegue producción en Railway |
| [`docs/planning/plan-rev2.md`](docs/planning/plan-rev2.md) | Arquitectura microservicios fases M0–M8 |
| [`AGENTS.md`](AGENTS.md) | Reglas de ingeniería, convenciones, decisiones |

---

## 📄 Licencia

MIT License — Libre uso, modificación y distribución. Ver [`LICENSE`](LICENSE) si existe.

---

> **NetAndes Telecom** — Sistema de cobranza ISP | M8 Demo Ready | `dev` branch