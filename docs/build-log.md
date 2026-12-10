# BUILD-LOG.md — Registro de construcción (Cobranza ISP)

Este archivo registra la evidencia verificable de cada slice o arreglo rápido. Solo se añade contenido; nunca se sobrescribe ni se registran secretos o datos personales.

## [BUILD] MIGRACIÓN — 2026-12-01 — Decisión de migración a microservicios
Tipo: DECISION_ARCHITECTURE
Referencias del plan: PLAN-REV2.md §0, PLAN.md §12 (última decisión registrada)
Referencias de auditoría: ninguna
Alcance: Registro de la decisión del usuario de migrar el sistema monolito modular a microservicios por requisito del curso; creación de PLAN-REV2.md y actualización de AGENTS.md. No se modifica código ni base de datos en esta entrada.
Cambios: PLAN-REV2.md creado en raíz; AGENTS.md actualizada con línea de arquitectura; docs/MATRIZ-BUENAS-PRACTICAS.md por crear.
Comandos: npx npm@11 install (para verificar compatibilidad de paquetes en monorepo); git status para inspeccionar estado real.
Verificación: PLAN-REV2.md leído y guardado; AGENTS.md con nueva línea; estado del repositorio inspeccionado en solo lectura.
Estado: DONE (documentación; sin código modificado aún).
Remediación de hallazgos: ninguna
Reversión: en M4 al cortar el monolito; antes de cada corte documentar cómo volver atrás (ver PLAN-REV2.md §7).
Notas: Migración por fases con patrón "estrangulador": el monolito funcional permanece hasta verificar cada extracción. Próxima fase: M0 Preparación. Se solicitará APRUEBO MICROSERVICIOS en sesión separada antes de continuar.

## [BUILD] SLICE-1 — 2026-11-26 — Modelo de datos y capa Prisma 7
Tipo: BUILD_SLICE
Referencias del plan: RF-01, RNF-01, RNF-02, RNF-05
Referencias de auditoría: ninguna
Alcance: Instalación de Prisma 7.10.1 + @prisma/adapter-pg, esquema relacional completo en prisma/schema.prisma, migración inicial, PrismaModule/PrismaService y pruebas contra cobranza_test.
Cambios: package.json, package-lock.json, prisma.config.ts, prisma/schema.prisma, prisma/migrations/20261126044702_inicio/migration.sql, src/prisma/prisma.service.ts, src/prisma/prisma.module.ts, src/prisma/prisma.service.spec.ts, src/app.module.ts, test/prisma-datos.e2e-spec.ts, vitest.config.e2e.ts, Dockerfile, .env.example, .gitignore, AGENTS.md, README.md.
Comandos: npx prisma migrate dev --name inicio; npx prisma generate; DB_NAME=cobranza_test npx prisma migrate deploy
Verificación: npm test (PASS, 2 archivos / 3 tests, exit 0); npm run test:e2e (PASS, 2 archivos / 3 tests, exit 0); npm run lint (PASS, 0 errores, exit 0); npm run build (PASS, exit 0).
Estado: DONE
Remediación de hallazgos: ninguna
Reversión: git revert del commit del slice 1; en PostgreSQL eliminar las 8 tablas y 8 enums creados por 20261126044702_inicio o restaurar respaldo previo.
Notas: Se usa Prisma 7.10.1 (estable; v8 aún en RC). Las pruebas e2e usan DB_NAME=cobranza_test para no alterar datos de desarrollo.

## [BUILD] SLICE-2 — 2026-11-26 — Clientes, Planes y Contratos (CRUD)
Tipo: BUILD_SLICE
Referencias del plan: RF-02, RF-03, RNF-01, RNF-02
Referencias de auditoría: ninguna
Alcance: CRUD de planes, clientes y contratos mínimos con validación, paginación e inactivación (sin borrado físico).
Cambios: src/planes/*, src/clientes/*, src/contratos/*, src/salud/salud.module.ts, src/test-support.ts, test (e2e de clientes/planes/contratos integrados en cobros/pagos).
Comandos: npm run build; npm run test:e2e.
Verificación: build PASS (exit 0); e2e PASS. (Nota: este slice llegó sin commit desde la sesión previa; se registra ahora.)
Estado: DONE
Remediación de hallazgos: ninguna
Reversión: git revert del commit; N/A (no hay migración nueva en este slice).
Notas: Pendiente de auditoría; validación de frontera y códigos 400/409/422 a verificar por AUDIT.

## [BUILD] SLICE-3 — 2026-11-26 — Cobros (generación mensual idempotente)
Tipo: BUILD_SLICE
Referencias del plan: RF-04, RNF-03
Referencias de auditoría: ninguna
Alcance: Generación mensual de cobros con idempotencia (ÚNICO contrato+periodo), omisión de contratos no ACTIVOS y cálculo de fechaVencimiento con meses cortos.
Cambios: src/cobros/*, test/cobros.e2e-spec.ts.
Comandos: npm run test:e2e.
Verificación: e2e PASS (idempotencia, meses cortos, omisión de estados).
Estado: DONE
Remediación de hallazgos: ninguna
Reversión: git revert del commit; N/A.
Notas: Llegó sin commit desde la sesión previa; se registra ahora. La generación manual quedó restringida a ADMIN en el slice 5.

## [BUILD] SLICE-4 — 2026-11-26 — Pagos (parcial/total, transacción)
Tipo: BUILD_SLICE
Referencias del plan: RF-05, RNF-03, RNF-05
Referencias de auditoría: ninguna
Alcance: Registro de pagos con transacción, actualización de estado del cobro (PENDIENTE/PARCIAL/PAGADO) y rechazo de pagos que exceden el saldo.
Cambios: src/pagos/*, test/pagos.e2e-spec.ts.
Comandos: npm run test:e2e.
Verificación: e2e PASS (parcial, total, exceso rechazado).
Estado: DONE
Remediación de hallazgos: ninguna
Reversión: git revert del commit; N/A.
Notas: Llegó sin commit desde la sesión previa; se registra ahora. Concurrencia (dos pagos simultáneos) a verificar por AUDIT.

## [BUILD] SLICE-5 — 2026-11-26 — Seguridad (JWT guard global + @Public, hash, roles)
Tipo: BUILD_SLICE
Referencias del plan: RF-06, RNF-01, RNF-04, RNF-05
Referencias de auditoría: ninguna
Alcance: Autenticación JWT con guard global (denegar por defecto) y @Public() para /health y /auth/login; autorización por rol con @Roles(); hash de contraseñas con scrypt (node:crypto, sin dependencia nueva); ConfigService exige JWT_SECRET (>=32 car.) sin valor por defecto; semilla de admin desde entorno (scripts/seed-admin.mjs, `npm run seed:admin`).
Cambios: src/auth/public.decorator.ts, src/auth/roles.decorator.ts, src/seguridad/*, src/config/config.service.ts, src/roles/roles.module.ts, src/salud/salud.controller.ts, src/cobros/cobros.controller.ts, src/prisma/prisma.service.ts (void $connect), scripts/seed-admin.mjs, package.json, .env.example, vitest.config.e2e.ts, test/seguridad.e2e-spec.ts, test/cobros.e2e-spec.ts, test/pagos.e2e-spec.ts, AGENTS.md.
Comandos: npm run build; npm test; npm run test:e2e; npm run lint.
Verificación: build PASS (exit 0); unit PASS (2/2); e2e PASS (25/25); lint PASS (exit 0, solo warnings preexistentes).
Estado: DONE
Remediación de hallazgos: ninguna
Reversión: git revert del commit; N/A (sin migración nueva).
Notas: Reemplaza la implementación previa (secreto por defecto, sin guard global, contraseñas en texto plano). JWT_SECRET obligatorio: la app no arranca sin él. Hash scrypt evita dependencias de terceros. Auditoría pendiente (roles finos de Gerencia/Auditor y throttler quedan [PROPUESTO]).

## [BUILD] SLICE-6 — 2026-11-26 — Recordatorios (notificador intercambiable, idempotente)
Tipo: BUILD_SLICE
Referencias del plan: RF-07, RNF-03, RNF-04
Referencias de auditoría: ninguna
Alcance: Notificador intercambiable (NotificadorSimulado por defecto, solo registra en consola y sin PII); generación idempotente de recordatorios PREVIO_3_DIAS y DIA_VENCIMIENTO con restricción única (cobroId, tipo); tarea programada diaria con @nestjs/schedule (America/Lima); endpoints POST /recordatorios/generar (ADMIN/COBRANZA) y GET /recordatorios.
Cambios: src/recordatorios/*, src/app.module.ts (ScheduleModule + RecordatoriosModule), package.json (@nestjs/schedule 12), test/recordatorios.e2e-spec.ts, AGENTS.md.
Comandos: npm install @nestjs/schedule@12; npm run build; npm test; npm run test:e2e; npm run lint.
Verificación: build PASS (exit 0); unit PASS (2/2); e2e PASS (29/29); lint PASS (exit 0).
Estado: DONE
Remediación de hallazgos: ninguna
Reversión: git revert del commit; N/A (sin migración nueva).
Notas: El envío real de correos queda BLOQUEANTE por proveedor/credenciales (Pregunta Abierta del plan); por eso el notificador es simulado. La idempotencia se apoya en la restricción única del modelo Recordatorio.

## [BUILD] SLICE-7 — 2026-11-26 — Despliegue en Railway (configuración + Dockerfile)
Tipo: BUILD_SLICE
Referencias del plan: RF-08, RNF-01, RNF-02
Referencias de auditoría: ninguna
Alcance: Preparar el despliegue en Railway. `resolverDatabaseUrl` ahora usa DATABASE_URL (referencia al Postgres de Railway); Dockerfile reutiliza node_modules de la etapa de build (evita que @prisma/client se regenere como CJS y rompa el import ESM en producción) y ejecuta `prisma migrate deploy` antes de `node dist/main`; healthcheck en /health; script `predeploy`.
Cambios: src/prisma/prisma.service.ts, Dockerfile, package.json (predeploy), README.md, AGENTS.md.
Comandos: docker build -t cobranza-isp:slice7 .; docker run (con DATABASE_URL, JWT_SECRET, PORT) y curl /health.
Verificación: build PASS (0); unit PASS (2/2); docker build PASS; contenedor PASS (migrate deploy "No pending migrations", "Nest application successfully started", GET /health = 200 {"status":"ok"}).
Estado: DONE (config preparada y verificada en local; el despliegue real en la cuenta Railway lo ejecuta el usuario).
Remediación de hallazgos: ninguna
Reversión: en Railway, volver al despliegue anterior; migraciones nuevas solo hacia adelante (documentar reversión antes de cada una).
Notas: Config-as-code está deprecado para servicios nuevos (fecha límite 2026-12-01): la configuración se hace por el dashboard (valores en README). RIESGO ABIERTO: respaldos/restauración de Railway no probados (RPO≤15min/RTO≤4h del informe podrían no cumplirse); hacer y documentar una prueba de restauración antes de producción. Límite de gasto a configurar por el usuario.
Corrección post-build de Railway: el esquema usaba `providerOutput` (campo inválido para prisma-client-js; el correcto es `output`), por lo que `prisma generate` generaba en node_modules/@prisma/client pero varios archivos importaban tipos desde ../generated/prisma/client.js (inexistente en build limpio). Se quitó `providerOutput` y se unificaron todos los imports de tipos a `@prisma/client`. Verificado con `docker build` desde cero (misma ruta que Railway) + contenedor: migrate deploy, Nest start, /health 200.

## [BUILD] M0 — 2026-12-01 — Preparación para migración a microservicios
Tipo: BUILD_SLICE_MICRO
Referencias del plan: PLAN-REV2.md §5 (Fases), M0
Referencias de auditoría: ninguna
Alcance: Configurar monorepo, ejecutar pruebas de caracterización del monolito actual, respaldo de la base de datos y comprobación del estado real. Establecer el entorno base para las siguientes fases.
Cambios: Crear branch feature/m0-preparacion; configurar npm workspaces (apps/, packages/, docs/); mover monolito actual a apps/monolito; actualizar docker-compose.yml y vitest.config.e2e.ts (puerto 5434).
Comandos: 
- git checkout -b feature/m0-preparacion main
- git status para inspeccionar estado actual
- npm run build para verificar que el monolito actual compila y pasa pruebas
- npm test para verificar pruebas unitarias
- npm run test:e2e para verificar pruebas de integración contra la base de datos de Docker
- pg_dump -U app -d cobranza -h 127.0.0.1:5434 > /tmp/cobranza_backup_$(date +%Y%m%d).sql (respaldo base)
- mkdir -p docs
Verificación: build PASS; unit PASS; e2e PASS (29/29 con puertos 3002/5434); respaldo de base verificado.
Estado: DONE (fase M0 completada; monorepo listo; próximas fases pending continuidad con APRUEBO MICROSERVICIOS).
Remediación de hallazgos: ninguna
Reversión: git checkout main; git branch -D feature/m0-preparacion; restaurar base desde /tmp/cobranza_backup_*.sql si fuera necesario.
Notas: Monolito actual (slices 1-7 funcionando) sirve como punto de referencia. Todas las bases de datos usan instancias locales con puertos alternativos (3002/5434) por ocupación de puertos nativos en el host. Patrón "estrangulador": el monolito permanece intacto mientras se configura la base para microservicios.

## [BUILD] M1 — 2026-12-01 — Broker RabbitMQ + notificaciones-service
Tipo: BUILD_SLICE_MICRO
Referencias del plan: PLAN-REV2.md §5 (M1), §7 (consistencia eventual, DLQ)
Referencias de auditoría: ninguna
Alcance: Levantar RabbitMQ en docker-compose; crear packages/eventos (contratos de eventos compartidos: EventoBase, EventoTipo, crearEvento); crear apps/notificaciones-service (NestJS que consume eventos de RabbitMQ, crea recordatorios idempotentes, cancela pendientes al pagar, envío simulado); integrar el monolito para emitir eventos (CobroGenerado, PagoRegistrado, CobroVencido, RecordatorioRequerido) con ClientRMQ + exchange 'cobranza' (topic).
Cambios:
- docker-compose.yml: servicio rabbitmq (rabbitmq:3.13-management-alpine), RABBITMQ_URL, API_PORT 3002.
- packages/eventos/: paquete @cobranza/eventos con contratos de eventos (src/index.ts, dist compilado).
- apps/notificaciones-service/: NestJS (prisma schema Recordatorio + EventoProcesado, migración init), NotificacionesModule/Service/Controller, EventosController (consumidor @EventPattern), main.ts con DLQ y noAck:false + nackOnInternalError.
- apps/monolito/src/eventos/: EventosModule (ClientRMQ con wildcards) + EventosService (emitir*).
- apps/monolito/src/cobros/cobros.service.ts: emite CobroGenerado al crear cobro.
- apps/monolito/src/pagos/pagos.service.ts: emite PagoRegistrado al registrar pago.
- apps/monolito/src/app.module.ts: importa EventosModule.
- vitest.config.e2e.ts (monolito): alias @cobranza/eventos a packages/eventos/src.
- tsconfigs (monolito y notificaciones-service): paths quitados para resolver @cobranza/eventos por node_modules (dist).
Comandos:
- docker compose up -d rabbitmq
- npm install @cobranza/eventos@file:../../packages/eventos --prefix apps/monolito (y notificaciones-service)
- npm install amqplib amqp-connection-manager --prefix apps/monolito (y notificaciones-service)
- npx prisma migrate dev --name init (en apps/notificaciones-service, DB notificaciones)
- npm run build; npm run test; npm run test:e2e (monolito)
- npm run test --prefix apps/notificaciones-service
- Verificación manual del flujo: POST /cobros/generar → evento CobroGenerado → recordatorio PREVIO_3_DIAS creado en notificaciones-service (GET /notificaciones); POST /pagos → evento PagoRegistrado → recordatorios cancelados (resultado ENVIADO, detalle "Cancelado por pago registrado"); mensaje malformado → cae en cola notificaciones.dlq.
Verificación: build monolito PASS (exit 0); unit monolito PASS (2/2); e2e monolito PASS (29/29); unit notificaciones-service PASS (4/4); build notificaciones-service PASS (exit 0); flujo manual end-to-end PASS (cobro→recordatorio, pago→cancelación, DLQ 1 mensaje en cola notificaciones.dlq).
Estado: DONE (fase M1 completada; broker y notificaciones-service funcionando; pendiente M2 Auth).
Remediación de hallazgos:
- ClientRMQ sin `wildcards: true` hace sendToQueue en vez de publicar al exchange → eventos no llegaban. Se añadió wildcards en EventosModule.
- ServerRMQ sin `wildcards: true` no bindea la cola al exchange por patrón → cola huérfana. Se añadió wildcards en main.ts.
- RMQ_DEFAULT_NOACK=true: sin noAck:false los mensajes se ackean al entregar y un fallo posterior no puede ir a DLQ. Se añadió noAck:false + nackOnInternalError:true.
- Ack/nack manual en el controller causaba "unknown delivery tag" (doble resolución). Se eliminó: NestJS maneja el settlement automáticamente.
- Deduplicación usaba correlationId (no presente en propiedades AMQP) → error uuid "unknown". Se cambió a evento.id (UUID del payload).
Reversión: docker compose rm rabbitmq; git revert del commit; eliminar apps/notificaciones-service y packages/eventos si se requiere.
Notas: Consistencia eventual: el recordatorio aparece segundos después del cobro. El envío real sigue simulado (proveedor pendiente, Pregunta Abierta del plan). Puertos usados en prueba: monolito 3004, notificaciones-service 3003, RabbitMQ 5672, Postgres 5434. rabbitmqctl reset se usó en desarrollo; en producción no aplica.

## [BUILD] M1-CI-RAILWAY — 2026-12-01 — Flujo de ramas, CI y habilitación Railway
Tipo: BUILD_SLICE_MICRO
Referencias del plan: PLAN-REV2.md §5 (M6 CI, M7 Railway), §7 (límites de gasto)
Referencias de auditoría: ninguna
Alcance: Establecer el flujo de ramas main→dev→feature; separar los clientes Prisma por servicio (outputs propios, reproducibles en CI/Docker); agregar CI (GitHub Actions) con lint, build, pruebas y audit sin bloqueo; y habilitar el despliegue en Railway del notificaciones-service (Dockerfile, docker-compose, variables y documentación) SIN desplegar.
Cambios:
- Ramas: creada `dev` desde `main` con avance fast-forward al estado monorepo (`e00206c`); trabajo en `feature/m1-ci-railway` desde `dev`.
- Prisma por servicio: `apps/monolito/prisma/schema.prisma` y `apps/notificaciones-service/prisma/schema.prisma` con `output = "../src/generated/prisma"`; imports de código de servicio a `../generated/prisma/client.js`; script `scripts/copy-generated.mjs` que copia `src/generated` a `dist/generated` en el build; `tsconfig.build.json` en notificaciones (rootDir ./src) igual que el monolito; `.gitignore` corregido a `**/src/generated/prisma/`; `git rm --cached apps/monolito/src/generated` (deja de versionarse; se regenera).
- Monorepo: `package.json` root con scripts build/build:all/test/test:notificaciones/lint:all (compila eventos → monolito → notificaciones); eliminados `apps/monolito/package-lock.json` y `apps/notificaciones-service/package-lock.json` (lock raíz único `package-lock.json` canónico); `npm install` sincroniza el lock (antes `--prefix` lo mantenía desincronizado y `npm ci` en Docker fallaba con EUSAGE).
- Docker: `apps/notificaciones-service/Dockerfile` (multi-stage con workspaces, prisma generate, build, migrate deploy, healthcheck `/notificaciones`, CMD `node dist/main.js`); `.dockerignore`.
- Compose: servicio `notificaciones` (build apps/notificaciones-service, DATABASE_URL a base lógica `notificaciones`, RABBITMQ_URL); `.env.example` con RABBITMQ_USER/PASS, DB_NAME_NOTIFICACIONES, NOTIFICACIONES_PORT.
- CI: `.github/workflows/ci.yml` (push a main/dev/features y PR; node 22; Postgres 16 service container; `npm ci --legacy-peer-deps`; prisma generate por servicio; build:all; prisma validate; unit monolito+notificaciones; migrate deploy monolito; e2e monolito; lint:all; `npm audit` JSON a artefacto sin bloquear).
- README: sección "Despliegue en Railway (Slice 7 + M1)" con los servicios api + notificaciones + rabbitmq + postgres, variables y healthchecks.
Comandos:
- git checkout -b dev main; git merge --ff-only e00206c; git checkout -b feature/m1-ci-railway dev
- rm -rf apps/monolito/src/generated apps/notificaciones-service/src/generated; npx prisma generate --schema apps/monolito/prisma/schema.prisma; npx prisma generate --schema apps/notificaciones-service/prisma/schema.prisma
- npm run build:all; npm run test; npm run test:notificaciones; npm run lint:all; npm run test:e2e (DB_HOST_PORT=5434)
- docker build -t cobranza-notificaciones:test -f apps/notificaciones-service/Dockerfile .
- docker run (red cobranza-isp_default, DATABASE_URL a host db/notificaciones, RABBITMQ_URL a rabbitmq) + curl /notificaciones (200)
- Verificación manual: generar cobro (periodo 2027-10) → evento → recordatorio en notificaciones (1); reset RabbitMQ + truncate tabla + flujo repetido estable.
Verificación: build:all PASS (0); unit monolito PASS (2/2); unit notificaciones PASS (4/4); e2e monolito PASS (29/29); lint:all PASS (exit 0, sin errores); docker build notificaciones PASS; contenedor notificaciones PASS (migrate deploy + Nest start + GET /notificaciones 200); flujo cobro→recordatorio PASS tras refactor Prisma.
Estado: DONE (CI y config de Railway listas; despliegue no ejecutado; pendiente M7 Railway real solo si lo pides).
Remediación de hallazgos:
- `npm ci` en Docker fallaba (EUSAGE): los `package-lock.json` de workspace generados con `--prefix` desincronizaban el lock raíz. Solución: lock raíz único + `npm install` en raíz; eliminados los locks de workspace.
- Dos services compartían `@prisma/client` global: un `prisma generate` pisaba al otro (el build del monolito fallaba tras generar notificaciones y viceversa). Solución: `output` por servicio + imports a `../generated/prisma/client.js` + copy-generated postbuild.
- tsc no copia el paquete generado Prisma al dist (es JS autocontenido): se perdió en producción. Solución: script `copy-generated.mjs` en el build de ambos servicios.
- `nest build` del notificaciones emitía a `dist/src/...` (tsconfig rootDir "."). Solución: `tsconfig.build.json` con rootDir ./src; CMD y start:prod a `dist/main.js`.
- `.gitignore` tenía `src/generated/prisma/` sin anclar a workspaces: los generados de `apps/...` NO quedaban ignorados y se versionaban (14 archivos TS de M0). Solución: `**/src/generated/prisma/` + `git rm --cached`.
Reversión: git revert del commit (rama feature/m1-ci-railway); para volver a cliente global, quitar `output` de ambos schemas y los imports `../generated`, y restaurar el lock de workspace.
Notas: La CI usa Postgres como service container (decisión del usuario). `npm audit` registra pero no bloquea (hay 1 crítica cross-spawn y altas en prisma/undici/tmp sin fix limpio; remediar en M6). No se desplegó a Railway ni se hizo push (pendiente aprobación). El notificaciones-service no tiene /health dedicado; el healthcheck usa GET /notificaciones.

## [BUILD] M1-CI-VERIFICACIÓN — 2026-12-01 — CI ejecutada y verde en GitHub Actions
Tipo: VERIFICACION
Referencias del plan: PLAN-REV2.md §5 (M6 CI)
Alcance: Tras el push de `dev` y `feature/m1-ci-railway`, ejecutar el workflow de CI en GitHub Actions y confirmar verde.
Comandos:
- git push -u origin dev; git push -u origin feature/m1-ci-railway
- gh run list / view (workflow CI)
Verificación: run inicial (46739557276) FALLÓ en el paso de migraciones por `prisma migrate deploy` desde la raíz (Prisma 7 no resuelve el datasource.url sin el prisma.config.ts del workspace). Fix `fix(ci): prisma migrate deploy desde apps/monolito` (working-directory: apps/monolito). Run 46744030451 (commit 13e0085): SUCCESS en 54-58s — npm ci, build:all, prisma validate, unit (monolito 2/2 + notif 4/4), e2e (6 archivos / 29 tests contra Postgres service container localhost:5432/cobranza), lint:all (exit 0), audit sin bloqueo con artefacto `npm-audit-reports` subido.
Estado: DONE (CI verde en `feature/m1-ci-railway`).
Hallazgo: warning de deprecación Node 20 en actions/checkout@v4, setup-node@v4, upload-artifact@v4 (el runner fuerza Node 24; no rompe). Opcional: subir a @v5 en M6.
Notas: No se desplegó a Railway (M7 sigue pendiente de aprobación). Las ramas `dev` y `feature/m1-ci-railway` existen en origin con upstream.

## [BUILD] M1-FIX-RAILWAY — 2026-12-02 — Build autosuficiente (prisma generate) y Dockerfiles del monorepo
Tipo: FIX
Referencias del plan: PLAN-REV2.md §5 (M6 CI), §6 (M7 despliegue)
Referencias de auditoría: deploy fallido de Railway (commit 79fe575, merge dev→main)
Alcance: Corregir el build de Railway, que falló con 73 errores de TypeScript porque el cliente Prisma no existía en el clon (`src/generated` está en `.gitignore` y el `build` no lo generaba). Dejar el build autosuficiente en Railpack, Docker y CI, alinear el arranque de producción y reparar el Dockerfile del monolito (quedó con rutas del repo pre-monorepo tras M0).
Causa raíz: `apps/monolito/package.json` compilaba con `nest build` sin ejecutar `prisma generate`; CI/local funcionaban solo porque lo ejecutaban aparte. Además Railway usa Railpack (no el Dockerfile) y tomó Node 26 (LTS) mientras CI/Docker usan 22.
Cambios:
- `apps/monolito/package.json`: nuevos scripts `prisma:generate` y `prisma:migrate` (el script raíz los invocaba y no existían); `build` = `prisma generate && nest build && copy-generated`; `start:prod` = `node dist/main.js`.
- `apps/notificaciones-service/package.json`: mismo patrón (`prisma generate` dentro del build, `start:prod` con `.js`).
- `apps/notificaciones-service/prisma.config.ts`: se quitó el `throw` cuando falta `DATABASE_URL` en producción. `generate`/`validate` no conectan y el build de imagen corría con `NODE_ENV=production` sin URL. `migrate deploy` sin URL falla igual al conectar (localhost), de forma explícita.
- `package.json` raíz: `start` = `prisma migrate deploy` (workspace monolito) + `start:prod`; ya no recompila con `nest start` en producción.
- `.nvmrc` = `22`: fija Node en Railpack (prioridad 3-4) y lo alinea con CI y los Dockerfiles (`node:22-alpine`).
- `apps/monolito/Dockerfile`: reescrito para el layout del monorepo (reutiliza el patrón del de notificaciones): copia los `package.json` de los workspaces para `npm ci`, construye eventos + monolito (con `prisma generate`), y en runtime copia `apps/monolito/dist`, `prisma`, `prisma.config.ts` y `packages/eventos/dist`. `CMD` aplica `migrate deploy` con la ruta absoluta del CLI y arranca `dist/main.js`.
- `apps/notificaciones-service/Dockerfile`: el build usa el script del workspace (que ya genera Prisma) en vez de un `prisma generate --schema` desde la raíz.
- `docker-compose.yml`: contexto de build en la raíz (`context: .` + `dockerfile: apps/...`) para ambos servicios, porque los Dockerfiles copian desde la raíz del monorepo.
- `.dockerignore` raíz (nuevo): excluye `node_modules`, `dist`, `coverage`, `.git`, `.env*`, `src/generated`.
- README: builders soportados (Railpack en la raíz vs Dockerfile por servicio con contexto raíz) y arranque de producción.
Comandos:
- rm -rf apps/*/src/generated apps/*/dist; NODE_ENV=production npm run build:all  (simula Railpack)
- npm run test; npm run test:notificaciones; npm run lint:all
- docker build -t cobranza-api:fix -f apps/monolito/Dockerfile .
- docker build -t cobranza-notificaciones:fix -f apps/notificaciones-service/Dockerfile .
- docker run api (Postgres 16 temporal) + curl /health
- DATABASE_URL=<postgres temporal> npm run test:e2e
Verificación: build:all con NODE_ENV=production PASS (genera ambos clientes y `dist/generated`); unit monolito 2/2 PASS; unit notificaciones 4/4 PASS; lint:all PASS (exit 0, 0 errores); docker build api PASS; docker build notificaciones PASS; contenedor api PASS (migración aplicada, `Nest application successfully started`, `GET /health` 200, sin RabbitMQ la conexión falla con warning y la app sigue); contenedor notificaciones: aplica `20261201145604_init` y arranca (el broker de prueba no levantó por un `eacces` del contenedor RabbitMQ en el host, ajeno al servicio); e2e monolito PASS (6 archivos / 29 tests).
Estado: DONE (pendiente push, PR a dev y merge dev→main para redesplegar en Railway).
Reversión: git revert del commit; restaurar `build` sin `prisma:generate` y el Dockerfile anterior (requiere ejecutar `prisma generate` manualmente antes de compilar).
Notas: `.nvmrc` hace que Railpack use Node 22 y evite el npm 12 del runner LTS (que bloquea install-scripts). Si algún día se activa `RAILPACK_PRUNE_DEPS`, `npm start` fallaría en `migrate deploy` por la ausencia del CLI `prisma` (devDependency); en ese caso mover `prisma` a dependencies o ejecutar las migraciones en un pre-deploy.

## [BUILD] M2 — 2026-12-02 — Auth (auth-service + JWT stateless + proxy temporal)
Tipo: FEATURE
Referencias del plan: PLAN-REV2.md §2 (arquitectura objetivo), §4 (seguridad entre servicios), §5 (fase M2)
Alcance: Extraer usuarios, roles y login a `apps/auth-service` con base lógica propia (`auth`). El monolito deja de ser dueño de los usuarios, valida el JWT de forma stateless y mantiene `/auth` y `/roles` como proxy HTTP temporal hasta que el gateway (M5) enrute esas rutas. Sin cambios en el contrato público: el cliente sigue llamando `POST /auth/login` en la API.
Decisiones:
- `auth-service` es la fuente de verdad (tabla `Usuario` en la base `auth`); el monolito conserva su tabla `Usuario` como **copia legacy** porque `Pago.usuarioId` y `Auditoria.usuarioId` tienen FK. Se elimina en el corte final (M7).
- Validación JWT stateless en el monolito: confía en la firma y en los claims `sub`/`rol`/`correo`. Contrapartida documentada: desactivar un usuario tarda hasta el TTL del token (1 h).
- `auth-service` sí valida contra su base en cada request (es el dueño) y aplica los mismos guards globales (`JwtAuthGuard` + `RolGuard`).
- Proxy temporal: el monolito reenvía `Authorization` y propaga el status del servicio (401/403/400/404). Si auth no responde en 5 s → 503. Se elimina en M5.
- `PUT /auth/usuario/:id/rol` deja de ser un no-op: ahora persiste el rol en `auth` (cambio de comportamiento, documentado). Los tokens ya emitidos conservan el rol anterior hasta expirar.
- `POST /roles` ya no devuelve el hash de la contraseña: selecciona solo campos públicos.
Cambios:
- Nuevo `apps/auth-service`: `package.json`, `tsconfig*`, `nest-cli.json`, `vitest.config*.ts`, `prisma/schema.prisma` + migración `20261202045002_init`, `prisma.config.ts` (usa `DB_NAME_AUTH` como fallback local), `Dockerfile`, `src/{main,app.module}`, `config`, `prisma`, `auth` (controlador, servicio, JWT, guards, decoradores, scrypt, util de roles), `roles`, `salud`, unitarias y e2e.
- Monolito: `jwt.strategy.ts` stateless; `seguridad.service.ts` pasa a cliente HTTP (login, cambio de rol, roles); `seguridad.controller.ts` y `rol.controller.ts` reenvían el token; `seguridad.module.ts` sin `PrismaModule`/`JwtModule`/`RolModule`; `RolModule` se registra en `AppModule`; `main.ts` ya no siembra al admin (vive en auth); se elimina `password.util.ts` del monolito.
- e2e del monolito: helper `test/helpers/auth.ts` firma tokens de prueba; cobros/pagos/recordatorios dejan de depender de `/auth/login`; `seguridad.e2e-spec.ts` usa un stub HTTP de auth-service para verificar el proxy (200/401/reenvío de token) y firma tokens para 401/403.
- Infra: `docker-compose.yml` con servicio `auth` (host 3004 → 3002), `AUTH_SERVICE_URL=http://auth:3002` en api, `JWT_SECRET` en api (faltaba: el contenedor no arrancaba), y `docker/init-db.sql` que crea `auth` y `notificaciones` con el volumen vacío.
- Dockerfiles de monolito y notificaciones copian `apps/auth-service/package.json` (npm ci exige todos los workspaces del lock); Dockerfile nuevo de auth.
- CI: `prisma generate`/`validate` y build de auth, unitarias de auth, creación de la base `auth`, migraciones y e2e de auth.
- Raíz: scripts `build:auth`, `test:auth`, `test:e2e:auth`, `start:dev:auth`; `build:all` y `lint:all` incluyen auth. `.env.example` y README/AGENTS actualizados.
Comandos:
- npm install --legacy-peer-deps   (registra el workspace auth-service y actualiza el lock)
- DATABASE_URL=postgresql://app:test@127.0.0.1:5435/auth npx prisma migrate dev --name init   (genera la migración en una BD temporal)
- NODE_ENV=production npm run build:all
- npm run test; npm run test:notificaciones; npm run test:auth; npm run lint:all
- DATABASE_URL=<postgres temporal>/cobranza_e2e npm run test:e2e
- DATABASE_URL=<postgres temporal>/auth npm run test:e2e:auth
- docker build -f apps/auth-service/Dockerfile .; docker build -f apps/monolito/Dockerfile .; docker build -f apps/notificaciones-service/Dockerfile .
- Humo con contenedores: auth sobre `auth_smoke` + monolito sobre `cobranza_smoke`, curl a /health, /auth/login, /auth/perfil, /clientes, /roles y PUT de rol.
Verificación: build con `NODE_ENV=production` PASS (3 clientes Prisma y `dist/generated`); unit monolito 2/2, notificaciones 4/4, auth 7/7; lint:all exit 0; e2e monolito 31/31 (6 archivos), e2e auth 12/12; docker build de los 3 servicios PASS; humo PASS: auth aplica `20261202045002_init` y siembra el admin, `/health` 200, login vía proxy 200 (token de 192 caracteres), `/auth/perfil` devuelve `{id, rol, correo}`, `/clientes` con token 200, clave incorrecta 401, `/roles` → `["ADMIN"]`, PUT de rol con ADMIN 200 y re-login con `rol: GERENCIA` (persistió), PUT con token COBRANZA 403; sin RabbitMQ el monolito solo emite warning.
Estado: DONE en local (verificado; pendiente commit, push y PR a dev; deploy real en M7).
Reversión: `git revert` del commit de M2; restaurar el seed en `main.ts` del monolito, el login local y los guards originales; eliminar el servicio `auth` del compose y las variables `AUTH_SERVICE_URL`/`DB_NAME_AUTH`; la base `auth` puede descartarse sin afectar `cobranza`.
Notas: La copia legacy de `Usuario` en el monolito mantiene las FK de `Pago`/`Auditoria`; si en el futuro se crean usuarios solo en auth, un `usuarioId` nuevo en un pago fallará la FK hasta que se elimine la restricción (M4/M7). `auth-service` aún no expone alta de usuarios (solo login, perfil, cambio de rol y consulta de roles). El proxy y la validación stateless son deliberadamente temporales: el gateway de M5 asumirá el enrutamiento y la validación centralizada.


## [BUILD] M3 — 2026-12-02 — Clientes (clientes-service, copia verificada, eventos y proxy)
Tipo: FEATURE
Referencias del plan: PLAN-REV2.md §2 (arquitectura objetivo), §3 (contratos de eventos), §5 (fase M3)
Alcance: Extraer planes, clientes y contratos a `apps/clientes-service` con base lógica propia (`clientes`). El monolito mantiene las rutas públicas como proxy temporal y espeja localmente lo escrito porque sigue generando cobros hasta M4. Sin cambios de contrato público.
Decisiones:
- `clientes-service` es la fuente de verdad de planes, clientes y contratos. La copia inicial se hace con un script idempotente que conserva ids/fechas, ajusta secuencias y **verifica** conteos, contratos activos y suma de precios antes de dar por buena la migración.
- Mientras cobros siga en el monolito (M3), el proxy espeja en su base local cada plan/cliente/contrato escrito en el servicio. Es "best effort" y se elimina en M4, cuando cobranza-service mantenga su copia por eventos.
- `clientes-service` publica `ContratoActivado`, `ContratoActualizado` y `ContratoSuspendido`. Se añadió `precioMensual` (opcional) a los dos primeros para que cobranza facture sin consultar a clientes.
- Rutas `/interno` (consultas servicio a servicio) cerradas por defecto y protegidas con `INTERNO_TOKEN` (comparación en tiempo constante); no se exponen por el gateway.
- Guards globales JWT + rol en el servicio nuevo; la validación es stateless (los usuarios viven en auth).
- Los errores de duplicado/inactivo pasan de 500 a 400/404 (mejora documentada).
Cambios:
- Nuevo `apps/clientes-service`: scaffold, `prisma/schema.prisma` + migración `20261202052553_init`, auth (guards/decoradores/estrategia), eventos, planes, clientes, contratos, interno, salud, unitarias (6), e2e (13), script de copia y Dockerfile.
- Monolito: `comun/` con `ProxyHttpService` y `CopiaLocalService`; los servicios de planes/clientes/contratos pasan a cliente HTTP con reenvío de `Authorization`; controladores con `CLIENTES_SERVICE_URL`; `GET /contratos/resumen` y `GET /planes/resumen` se declaran antes de `:id` (antes los absorbía la ruta paramétrica).
- e2e de seguridad: el stub ahora también responde `GET /clientes`; se define `CLIENTES_SERVICE_URL`.
- Infra: compose con `clientes` (3005→3001) y `CLIENTES_SERVICE_URL`/`INTERNO_TOKEN` en api; `docker/init-db.sql` crea `clientes`; Dockerfiles de los 4 servicios copian el nuevo `package.json`; CI genera/valida/compila/prueba y migra la base `clientes` para e2e.
- Raíz: `build:clientes`, `test:clientes`, `test:e2e:clientes`, `start:dev:clientes`; `build:all`/`lint:all` incluyen clientes. README, AGENTS y `.env.example` actualizados.
Comandos:
- npm install --legacy-peer-deps
- DATABASE_URL=postgresql://app:test@127.0.0.1:5435/clientes npx prisma migrate dev --name init
- NODE_ENV=production npm run build:all
- npm run test; npm run test:notificaciones; npm run test:auth; npm run test:clientes; npm run lint:all
- DATABASE_URL=<postgres temporal>/cobranza_e2e npm run test:e2e
- DATABASE_URL=<postgres temporal>/clientes_e2e npm run test:e2e:clientes
- ORIGEN_DATABASE_URL=.../cobranza_demo DESTINO_DATABASE_URL=.../clientes_demo node apps/clientes-service/scripts/copiar-desde-monolito.mjs
- docker build -f apps/{clientes-service,monolito,auth-service,notificaciones-service}/Dockerfile .
- Humo con contenedores: auth + clientes + monolito sobre bases temporales; login, alta de plan/cliente/contrato vía proxy, duplicado 400, espejo local y generación de cobros.
Verificación: build con NODE_ENV=production PASS (4 servicios); unit 2/2 monolito, 4/4 notificaciones, 7/7 auth, 6/6 clientes; lint:all exit 0; e2e monolito 31/31 (6 archivos), auth 12/12, clientes 13/13; docker build 4/4 PASS; copia PASS (2 planes, 2 clientes, 2 contratos; conteos y suma 219.80 coinciden; `--verificar` PASS); humo PASS: login 200, alta de plan/cliente/contrato vía proxy, duplicado 400, espejo local 1/1/1, `POST /cobros/generar` → 1 generado, `/contratos/resumen` → 1 ACTIVO.
Estado: DONE en local (pendiente commit, push y PR a dev; deploy real en M7).
Reversión: `git revert` del commit de M3; devolver los servicios de planes/clientes/contratos del monolito a Prisma, eliminar `comun/`, quitar el servicio `clientes` del compose y las variables `CLIENTES_SERVICE_URL`/`DB_NAME_CLIENTES`/`INTERNO_TOKEN`; la base `clientes` puede descartarse (el monolito conserva sus datos).
Notas: La copia debe ejecutarse **antes** de enrutar tráfico al servicio para que los ids no choquen con los nuevos. Si el espejo local falla, la operación remota ya confirmada no se revierte (se registra el aviso); es deuda transitoria de M3. Los eventos de contrato aún no tienen outbox (M6): sin broker se pierden y cobranza deberá reconciliar. `clientes-service` no expone alta de usuarios (eso es auth).

## [BUILD] M4 — 2026-12-02 — Cobranza (cobranza-service: cobros, pagos, recordatorios, eventos)
Tipo: FEATURE
Referencias del plan: PLAN-REV2.md §2 (arquitectura objetivo), §3 (contratos de eventos), §5 (fase M4)
Alcance: Extraer la lógica de cobros, pagos y recordatorios del monolito a `apps/cobranza-service` con base lógica propia (`cobranza_svc`). El monolito pasa a ser proxy HTTP temporal de `/cobros`, `/pagos` y `/recordatorios` hasta que el gateway (M5) enrute esas rutas. `cobranza-service` es la **fuente de verdad** de cobros, pagos, recordatorios y la copia local de contratos (mantenida por eventos de clientes-service). Sin cambios de contrato público.
Decisiones:
- `cobranza-service` expone: `POST /cobros/generar` (ADMIN), `GET /cobros` (COBRANZA/ADMIN/GERENCIA/AUDITOR), `GET /cobros/resumen`, `GET /cobros/:id`, `POST /pagos` (COBRANZA/ADMIN), `POST /recordatorios/generar` (ADMIN/COBRANZA), `GET /recordatorios` (ADMIN/COBRANZA/GERENCIA/AUDITOR). Listados enriquecidos con datos de `clientes-service` (cliente, plan, precio).
- La generación mensual mantiene idempotencia (ÚNICO contrato+periodo), omite no ACTIVOS y capea el día de vencimiento a meses cortos (28/29/30/31).
- Pagos: parcial/total, rechazo si excede saldo, serialización concurrente (transacción + SELECT ... FOR UPDATE) — solo uno se acepta.
- Recordatorios: tarea programada diaria que emite `PREVIO_3_DIAS` y `VENCIDO_1_DIA`; marca `VENCIDO` los cobros `PENDIENTE` con `fechaVencimiento < ahora`. Cancelación automática si el cobro se paga.
- Eventos consumidos: `ContratoActivado` (con `precioMensual`), `ContratoActualizado` (con `precioMensual`), `ContratoSuspendido` — idempotentes por UUID (`EventoProcesado`). `cobranza-service` mantiene su propia tabla `Contrato` para facturar sin consultar a clientes.
- Auth: JWT stateless (firma + claims), guards globales + `@Public()` + `@Roles()`. Los usuarios viven en `auth-service`.
- Monolito: `/cobros`, `/pagos`, `/recordatorios` ahora son `ProxyHttpService` que reenvían `Authorization` y la cabecera `INTERNO_TOKEN` a `cobranza-service` y `notificaciones-service`. `CopiaLocalService` espeja lo escrito (best effort, deuda transitoria M3→M4).
- Se eliminan del monolito: `ScheduleModule`, `Notificador`, `EventosModule` (se mueven a cobranza-service).
- Infra: compose con `cobranza` (puerto 3005 → 3006 host), `docker/init-db.sql` crea `cobranza_svc`; Dockerfiles de los 5 servicios copian `apps/cobranza-service/package.json`.
- CI: `prisma generate`/`validate`/`build`/`test`/`test:e2e` de cobranza-service; e2e monolito con stub que verifica proxy (reenvío de método/ruta/cuerpo/Authorization, 403 sin llamar al servicio si el rol no tiene permiso).
- Raíz: `build:cobranza`, `test:cobranza`, `test:e2e:cobranza`, `start:dev:cobranza`; `build:all`/`lint:all` incluyen cobranza. README, AGENTS y `.env.example` actualizados.
Cambios:
- Nuevo `apps/cobranza-service`: scaffold completo (`package.json`, `tsconfig*`, `nest-cli.json`, `vitest.config*.ts`, `prisma/schema.prisma` + migración `20261202060220_init`, `prisma.config.ts`, `Dockerfile`, `src/{main,app.module}`, `config`, `prisma`, `auth`, `cobros`, `pagos`, `recordatorios`, `eventos`, `clientes`, `salud`), unitarias (3), e2e (15), helper de tokens de prueba.
- Monolito: servicios de cobros/pagos/recordatorios reescritos como proxies HTTP; `app.module.ts` sin `ScheduleModule` ni `EventosModule`; `config.service.ts` con `COBRANZA_SERVICE_URL` y `NOTIFICACIONES_SERVICE_URL`; tests e2e de cobros/pagos/recordatorios reemplazados por `proxies-cobranza.e2e-spec.ts` (stub único).
- Eliminados: `apps/monolito/src/eventos/`, `apps/monolito/src/recordatorios/notificador.ts`, tests e2e antiguos de cobros/pagos/recordatorios.
Comandos:
- npm install --legacy-peer-deps
- DATABASE_URL=postgresql://app:test@127.0.0.1:5435/cobranza_svc npx prisma migrate dev --name init
- NODE_ENV=production npm run build:all
- npm run test; npm run test:notificaciones; npm run test:auth; npm run test:clientes; npm run test:cobranza; npm run lint:all
- DATABASE_URL=<postgres temporal>/cobranza_e2e npm run test:e2e
- DATABASE_URL=<postgres temporal>/auth_e2e npm run test:e2e:auth
- DATABASE_URL=<postgres temporal>/clientes_e2e npm run test:e2e:clientes
- DATABASE_URL=<postgres temporal>/cobranza_svc_e2e npm run test:e2e:cobranza
- docker build -f apps/{cobranza-service,monolito,auth-service,notificaciones-service,clientes-service}/Dockerfile .
- Humo integrado (5 contenedores + RabbitMQ + 5 bases lógicas): login auth → alta plan/cliente/contrato via proxy clientes → generación de cobros via proxy cobranza (1 generado) → pago total → cobro PAGADO → recordatorios → listado notificaciones.
Verificación: build con NODE_ENV=production PASS (5 servicios); unit 2/2 monolito, 4/4 notificaciones, 7/7 auth, 6/6 clientes, 3/3 cobranza; lint:all exit 0 (0 errores); e2e monolito 20/20 (4 archivos), auth 12/12, clientes 13/13, cobranza 15/15; docker build 5/5 PASS; humo integrado PASS: cobro generado via proxy, pago registrado, recordatorio emitido, listado enriquecido con datos de clientes.
Estado: DONE en local (pendiente commit, push y PR a feature/m3-clientes; deploy real en M7).
Reversión: `git revert` del commit de M4; devolver los servicios de cobros/pagos/recordatorios del monolito a Prisma, eliminar `ProxyHttpService` de `comun/`, quitar el servicio `cobranza` del compose y las variables `COBRANZA_SERVICE_URL`/`NOTIFICACIONES_SERVICE_URL`/`DB_NAME_COBRANZA`; la base `cobranza_svc` puede descartarse (el monolito conserva su copia legacy con FKs).
Notas: La validación JWT stateless en cobranza-service y monolito es deliberada (confianza en firma/claims, TTL 1 h). El espejo local en el monolito es "best effort": si falla, la operación remota ya confirmada no se revierte (se registra aviso); es deuda transitoria que se elimina en M5 con el gateway. Los eventos de contrato vienen de clientes-service vía RabbitMQ; sin broker se pierden y cobranza deberá reconciliar (outbox en M6). La copia local de contratos en cobranza-service permite facturar sin consultar a clientes en caliente.
