# AGENTS.md — memoria del proyecto

## Qué es
Sistema de cobranza de un ISP (caso de estudio NetAndes Telecom) que reemplaza Excel.
Todo el proyecto (código, comentarios, commits, docs) va **en español**.

## Stack
NestJS 12 (ESM, Vitest) · PostgreSQL 16 · Prisma (desde el slice 1) · Docker · Railway.
Nest 12 es ESM: los imports relativos terminan en `.js`; no existe `__dirname`;
los mocks son `vi.fn()`. Docs: https://docs.nestjs.com/llms.txt

## Convenciones
- Un solo servicio (monolito modular); tareas programadas con `@nestjs/schedule`.
- Sin secretos en el repositorio: variables de entorno + `.env.example`.
- Commits con Conventional Commits.
- Un slice a la vez, con pruebas.

## Decisiones
- Railway en lugar de AWS (más simple). Ojo: sus respaldos son más limitados que RDS
  y afectan la meta RPO/RTO del informe; verificar en la documentación de Railway.
- Se quitó la telemetría de terceros (NestJS Observe) que traía el scaffold: no se pidió.
- Facturación electrónica SUNAT fuera del MVP.
- Prisma 7.10.1 con `@prisma/adapter-pg` y `prisma.config.ts`; pruebas e2e aisladas en base `cobranza_test`.

## Avance
- [x] Slice 0: base NestJS + /health + Docker
- [x] Slice 1: Datos (Prisma 7.10.1 + esquema + migración inicial)
- **Arquitectura: PLAN-REV2.md reemplaza las decisiones de PLAN.md → migración a microservicios por decisión del curso (fase M0 en adelante)**
- [x] Slice 2: Clientes/Planes/Contratos (CRUD, validación, inactivación)
- [x] Slice 3: Cobros (generación mensual idempotente, vencimiento meses cortos)
- [x] Slice 4: Pagos (parcial/total, exceso rechazado, transacción)
- [x] Slice 5: Seguridad (JWT guard global + @Public, hash scrypt, roles, semilla admin)
- [x] Slice 6: Recordatorios (notificador intercambiable simulado, idempotente, cron diario)
- [x] Slice 7: Despliegue Railway (Dockerfile + migrate deploy + /health; config por dashboard)
- [x] Fase M0: Preparación (Monorepo, pruebas de caracterización, respaldo DB)
