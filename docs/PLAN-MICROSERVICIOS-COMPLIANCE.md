# Plan de Acción: Cumplimiento Estricto Arquitectura Microservicios

**Rama:** `feature/microservices-compliance`
**Objetivo:** Cerrar brechas identificadas vs estándar hexagonal + resiliencia + observabilidad + contratos formales
**Fecha:** 2026-12-08

---

## 📋 Resumen de Brechas (Gap Analysis)

| Brecha | Prioridad | Esfuerzo | Riesgo |
|--------|-----------|----------|--------|
| 1. Eliminar monolito legacy | 🔴 Crítica | Bajo | Bajo (ya deprecated en M8) |
| 2. Correlation-id propagation | 🔴 Crítica | Medio | Bajo |
| 3. OpenTelemetry + métricas | 🟡 Alta | Medio | Medio |
| 4. Timeouts/Retries HTTP en proxy | 🟡 Alta | Bajo | Bajo |
| 5. Contratos OpenAPI versionados | 🟡 Alta | Medio | Bajo |
| 6. Outbox pattern (eventos confiables) | 🟠 Media | Alto | Medio |
| 7. Circuit breaker | 🟠 Media | Medio | Medio |
| 8. Hexagonal architecture (piloto auth-service) | 🟢 Baja | Alto | Alto (refactor) |

---

## 🎯 Fases de Implementación

### FASE 1: Limpieza y Fundamentos (1-2 días)
- [ ] **1.1** Eliminar `apps/monolito/` completo (código, Dockerfile, docker-compose, scripts)
- [ ] **1.2** Añadir `correlation-id` middleware en `packages/comun/` y propagar en gateway proxy
- [ ] **1.3** Configurar timeouts y retries en `ProxyHttpService` (gateway → servicios)

### FASE 2: Observabilidad Distribuida (2-3 días)
- [ ] **2.1** Añadir `@opentelemetry/api`, `@opentelemetry/sdk-node`, `@opentelemetry/auto-instrumentations-node`
- [ ] **2.2** Configurar `OtelModule` compartido en `packages/comun/` o `packages/observabilidad/`
- [ ] **2.3** Exportar trazas a console (dev) / OTLP (prod) + métricas Prometheus (`/metrics`)
- [ ] **2.4** Añadir `correlation-id` a logs estructurados (pino) en todos los servicios

### FASE 3: Contratos Formales (2-3 días)
- [ ] **3.1** Crear `packages/contracts/` con schemas OpenAPI 3.1 por servicio
- [ ] **3.2** Generar clientes TypeScript tipo-seguros con `openapi-typescript` o `orval`
- [ ] **3.3** Validar requests/responses en runtime con `zod` + `@nestjs/zod` en controllers
- [ ] **3.4** Tests de contrato básicos (schema validation) en CI

### FASE 4: Resiliencia (2-3 días)
- [ ] **4.1** Implementar **Outbox Pattern** en `cobranza-service` y `clientes-service`
  - Tabla `outbox_event` + proceso de publicación (cron o transaccional)
  - Garantiza *at-least-once* + idempotencia en consumidores
- [ ] **4.2** Añadir **Circuit Breaker** en `ProxyHttpService` (ej. `@nestjs/terminus` + `opossum` o manual)
- [ ] **4.3** Timeouts configurables por servicio + retry con backoff exponencial

### FASE 5: Hexagonal Pilot (opcional, 3-5 días)
- [ ] **5.1** Refactor `auth-service` a capas: `domain/`, `application/`, `infrastructure/`
- [ ] **5.2** Entidades puras en `domain/` (sin decoradores NestJS)
- [ ] **5.3** Casos de uso en `application/use-cases/` + puertos (interfaces) en `application/ports/`
- [ ] **5.4** Adaptadores Prisma, HTTP, JWT en `infrastructure/`
- [ ] **5.5** Documentar patrón para replicar en otros servicios

---

## ✅ Criterios de Aceptación (Definition of Done)

### Fase 1
- [ ] `docker-compose.yml` sin `monolito`, `api`, ni referencias a `cobranza` DB legacy
- [ ] `docker compose up -d` levanta 5 servicios + gateway + db + rabbitmq sin errores
- [ ] `curl -H "x-correlation-id: test-123" http://127.0.0.1:3100/health` → logs muestran `correlation-id`
- [ ] Proxy HTTP tiene timeout 5s + retry 2x con backoff

### Fase 2
- [ ] Todos los servicios exponen `/metrics` (Prometheus format)
- [ ] Trazas visibles en console (dev) con `trace-id`, `span-id`, `correlation-id`
- [ ] Logs JSON incluyen `correlation-id` automáticamente

### Fase 3
- [ ] `packages/contracts/` publica `@cobranza/contracts` con OpenAPI por servicio
- [ ] Gateway y servicios validan request/response contra schema (zod)
- [ ] CI falla si hay breaking change en contratos sin version bump

### Fase 4
- [ ] Eventos `ContratoActivado`, `PagoRegistrado` persisten en outbox antes de publicar
- [ ] Consumidor idempotente probado con duplicados
- [ ] Circuit breaker abre tras 5 errores 5xx en 10s, half-open a los 30s

### Fase 5
- [ ] `auth-service` compila y tests pasan con nueva estructura
- [ ] No hay imports de `@nestjs/*` en `domain/` ni `application/`
- [ ] README en `auth-service` explica la arquitectura

---

## 🧪 Testing Local

```bash
# 1. Levantar stack completo
docker compose -f docker-compose.yml -f docker-compose.demo.yml up -d --build

# 2. Verificar health + métricas + trazas
curl http://127.0.0.1:3100/health
curl http://127.0.0.1:3100/metrics
curl -H "x-correlation-id: demo-001" http://127.0.0.1:3100/auth/perfil

# 3. Flujo completo con correlation-id
./scripts/demo-aws/levantar.sh  # adaptado a nueva arquitectura

# 4. Panel visual
./scripts/demo-aws/panel.sh

# 5. Tests
npm run test:unit
npm run test:e2e
npm run lint:all
npm run build:all
```

---

## 📦 Entregables por Fase

| Fase | Branch | PR Target | Docs Actualizados |
|------|--------|-----------|-------------------|
| 1 | `feature/microservices-compliance` | `dev` | `README.md`, `DEPLOY-RAILWAY.md` |
| 2 | `feature/observabilidad-dt` | `feature/microservices-compliance` | `docs/OBSERVABILIDAD.md` |
| 3 | `feature/contratos-openapi` | `feature/microservices-compliance` | `packages/contracts/README.md` |
| 4 | `feature/resiliencia-outbox` | `feature/microservices-compliance` | `docs/RESILIENCIA.md` |
| 5 | `feature/hexagonal-auth-pilot` | `feature/microservices-compliance` | `apps/auth-service/ARCHITECTURE.md` |

---

## ⚠️ Riesgos y Mitigación

| Riesgo | Impacto | Mitigación |
|--------|---------|------------|
| Romper demo M8 al quitar monolito | Alto | Probar `levantar.sh` y `panel.sh` tras cada fase; mantener `docker-compose.demo.yml` funcional |
| OpenTelemetry añade latencia | Medio | Sampler `ParentBasedTraceIdRatio` 0.1 en dev, 0.01 en prod |
| Outbox requiere migración DB | Medio | Migración Prisma idempotente; backfill opcional |
| Hexagonal pilot rompe tests | Alto | Refactor incremental: 1 módulo a la vez, tests pasando siempre |

---

## 📝 Notas de Implementación

- **No tocar `main` ni `dev`** hasta PR aprobado con CI verde
- **Commits atómicos** por tarea (Conventional Commits)
- **Documentar decisiones** en `docs/adr/` (Architecture Decision Records)
- **Mantener compatibilidad** con variables `.env.example` y `docker-compose.demo.yml`

---

**Estado actual:** FASE 1 pendiente de inicio
**Próximo paso:** Ejecutar 1.1 - Eliminar monolito legacy