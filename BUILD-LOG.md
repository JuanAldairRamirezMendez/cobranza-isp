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
