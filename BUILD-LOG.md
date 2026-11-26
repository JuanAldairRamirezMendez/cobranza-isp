# BUILD-LOG.md — Registro de construcción (Cobranza ISP)

Este archivo registra la evidencia verificable de cada slice o arreglo rápido. Solo se añade contenido; nunca se sobrescribe ni se registran secretos o datos personales.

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
