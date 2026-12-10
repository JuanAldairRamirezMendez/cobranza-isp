# AGENTS.md — memoria del proyecto

## Qué es
Sistema de cobranza de un ISP (caso de estudio NetAndes Telecom) que reemplaza Excel.
Todo el proyecto (código, comentarios, commits, docs) va **en español**.

## Stack
NestJS 12 (ESM, Vitest) · PostgreSQL 16 · Prisma (desde el slice 1) · Docker · Railway.
Demo local con AWS Emulator (S3, SESv2 y Secrets Manager) para mostrar el sistema desplegado.
Nest 12 es ESM: los imports relativos terminan en `.js`; no existe `__dirname`;
los mocks son `vi.fn()`. Docs: https://docs.nestjs.com/llms.txt

## Convenciones
- Monorepo con seis servicios (monolito, auth-service, clientes-service, cobranza-service, notificaciones-service, gateway-service); tareas programadas con `@nestjs/schedule`.
- Sin secretos en el repositorio: variables de entorno + `.env.example`.
- Commits con Conventional Commits.
- Ramas: `main` → `dev` → `feature/fix/bugs` (toda rama de trabajo sale de `dev`; `dev` se integra a `main`).
- Un slice a la vez, con pruebas.

## Decisiones
- Railway en lugar de AWS (más simple). En monorepo se despliega un servicio por app con contexto
  de build = raíz del repo (`Root Directory` vacío + `Dockerfile Path` por servicio). Ojo: sus
  respaldos son más limitados que RDS y afectan la meta RPO/RTO del informe; verificar en la
  documentación de Railway.
- Se quitó la telemetría de terceros (NestJS Observe) que traía el scaffold: no se pidió.
- Facturación electrónica SUNAT fuera del MVP.
- Prisma 7.10.1 con `@prisma/adapter-pg` y `prisma.config.ts`; pruebas e2e aisladas en base `cobranza_test`.
- Monorepo npm con UN lock en la raíz; los `package-lock.json` por workspace quedan fuera.
- Cada servicio genera su cliente Prisma a `src/generated/prisma` (`output` en el schema) para
  no pisarse; el build copia el generado a `dist/generated` (script `scripts/copy-generated.mjs`).
- El build de cada workspace ejecuta `prisma generate` antes de `nest build` (Railpack, Docker y
  CI no necesitan pasos extra). `npm start` en la raíz aplica migraciones y arranca `dist/main.js`.
  Node fijado en `.nvmrc` (22) para que Railpack use la misma versión que CI/Docker.
- Fase M2: `auth-service` es la fuente de verdad de usuarios y roles (base lógica `auth`). El
  monolito valida el JWT de forma **stateless** (confía en la firma y claims; desactivar un usuario
  tarda hasta el TTL de 1 h) y hace de **proxy temporal** de `/auth` y `/roles` hasta que el
  gateway (M5) enrute esas rutas. La tabla `Usuario` del monolito se conserva como copia legacy
  para las claves foráneas de `Pago`/`Auditoria` hasta el corte final.
- Fase M3: `clientes-service` es dueño de planes, clientes y contratos (base lógica `clientes`).
  El monolito mantiene `/planes`, `/clientes` y `/contratos` como **proxy temporal** y espeja en
  su base local lo que se escribe, porque hasta M4 sigue generando cobros. La copia inicial se
  hace con `services/clientes-service/scripts/copiar-desde-monolito.mjs` (idempotente y con
  verificación de conteos). `clientes-service` publica `ContratoActivado/Actualizado/Suspendido`
  (con `precioMensual`) para que cobranza mantenga su copia local; las rutas `/interno` se
  protegen con `INTERNO_TOKEN`.
- Fase M4: `cobranza-service` es la fuente de verdad de cobros, pagos, recordatorios y la copia
  local de contratos (base lógica `cobranza_svc`). El monolito mantiene `/cobros`, `/pagos` y
  `/recordatorios` como **proxy temporal** reenviando `Authorization` y `INTERNO_TOKEN` a
  `cobranza-service` y `notificaciones-service`; espeja en su base local lo que se escribe
  (best effort, deuda transitoria M3→M4). `cobranza-service` consume eventos
  `ContratoActivado/Actualizado/Suspendido` de `clientes-service` vía RabbitMQ.
- Fase M5: `gateway-service` es el punto de entrada único (puerto 3000). Enruta a `auth-service`
  (`/auth`, `/roles`), `clientes-service` (`/planes`, `/clientes`, `/contratos`),
  `cobranza-service` (`/cobros`, `/pagos`, `/recordatorios`) y `notificaciones-service`
  (`/notificaciones`). Reenvía cabeceras `Authorization` e `INTERNO_TOKEN`. No tiene lógica de
  negocio ni base de datos propia (solo tabla `HealthCheck` para `/health`). El monolito deja de
  ser proxy y se prepara para ser desactivado. El gateway usa JWT guard global stateless.
- CI (GitHub Actions): lint, build, unit+e2e (Postgres service container) y `npm audit` que
  registra sin bloquear (pendiente remediar críticas/altas en M6). No se hace push/deploy sin aprobación.
- Despliegue: Railway (un servicio por app, RabbitMQ como servicio Docker, Postgres con bases
  lógicas por servicio). Ver `docs/deploy/railway.md`.
- Demo M8 con AWS Emulator local (`docs/deploy/aws-demo.md`): no requiere cuenta AWS ni reemplaza la
  arquitectura. PostgreSQL y RabbitMQ siguen reales; S3, SESv2 y Secrets Manager se emulan y
  solo se usan en `notificaciones-service` con `DEMO_AWS=true` (overlay
  `infra/compose/docker-compose.demo.yml`). RDS y ECS no se usan porque el emulador solo expone su API de
  control. Telemetría del emulador apagada; TLS desactivado solo en el contenedor de la demo
  porque el certificado es para `127.0.0.1`.

## Avance
- [x] Slice 0: base NestJS + /health + Docker
- [x] Slice 1: Datos (Prisma 7.10.1 + esquema + migración inicial)
- **Arquitectura: docs/planning/plan-rev2.md reemplaza las decisiones de PLAN.md → migración a microservicios por decisión del curso (fase M0 en adelante)**
- [x] Slice 2: Clientes/Planes/Contratos (CRUD, validación, inactivación)
- [x] Slice 3: Cobros (generación mensual idempotente, vencimiento meses cortos)
- [x] Slice 4: Pagos (parcial/total, exceso rechazado, transacción)
- [x] Slice 5: Seguridad (JWT guard global + @Public, hash scrypt, roles, semilla admin)
- [x] Slice 6: Recordatorios (notificador intercambiable simulado, idempotente, cron diario)
- [x] Slice 7: Despliegue (Dockerfile + migrate deploy + /health; config por dashboard Railway)
- [x] Fase M0: Preparación (Monorepo, pruebas de caracterización, respaldo DB)
- [x] Fase M1: Broker + notificaciones (RabbitMQ, @cobranza/eventos, notificaciones-service con
  DLQ, eventos del monolito) + CI (GitHub Actions, verde en feature/m1-ci-railway) + config Railway.
  Ramas `dev` y `feature/m1-ci-railway` en origin.
- [x] Fase M2: Auth (auth-service con base `auth`, login/perfil/roles, validación JWT stateless
  en el monolito, proxy temporal `/auth` y `/roles`, compose/CI/docs). Pendiente: M3 Clientes.
- [x] Fase M3: Clientes (clientes-service con base `clientes`, CRUD de planes/clientes/contratos,
  eventos de contrato, copia verificada desde el monolito, proxy + espejo local, compose/CI/docs).
  Pendiente: M4 Cobranza.
- [x] Fase M4: Cobranza (cobranza-service con base `cobranza_svc`, cobros/pagos/recordatorios,
  eventos de contrato, proxy temporal en monolito, compose/CI/docs).
- [x] Fase M5: Gateway (gateway-service con base `gateway`, enrutamiento a todos los microservicios,
  JWT stateless, proxy temporal del monolito eliminado, compose/CI/docs).
- [x] Fase M6: Observabilidad (logs estructurados nestjs-pino en 6 servicios) + Remediación npm audit
  (overrides effect). CI verde en main.
- [x] Fase M7: Deploy Railway (un servicio por app con Dockerfile en contexto raíz, RabbitMQ Docker,
  Postgres con 5 bases lógicas, CI verde en main). Documentación en `docs/deploy/railway.md`.
  Pendiente: ejecución en dashboard de Railway.
- [x] Fase M8: Demo local con AWS Emulator (S3, SESv2 y Secrets Manager en notificaciones-service,
  overlay `infra/compose/docker-compose.demo.yml`, scripts de aprovisionamiento/flujo/verificación y
  `docs/deploy/aws-demo.md`). No requiere cuenta AWS y no altera el despliegue real.
- [x] Frontend W3–W6 (`apps/web`): configuración de producción, API real contra el gateway, páginas
  con datos reales y verificación punta a punta. No hay datos mock; MFA se muestra como «No disponible».
