# URLs y Puntos de Acceso del Proyecto

> **Última actualización:** 2026-12-08  
> **Versión:** M8 (Demo AWS Emulator + Panel)  
> **Stack:** NestJS 12 (Monorepo 6 servicios) · PostgreSQL 16 · Prisma 7.10 · RabbitMQ · Docker · AWS Emulator

---

## 1. Panel de Demostración AWS (Nuevo en M8)
Interfaz web estilo **AWS Management Console** para visualizar el estado del emulador y los contenedores en tiempo real.

| URL | Descripción |
|-----|-------------|
| `http://127.0.0.1:8090` | Panel visual: S3 buckets, objetos, identidades SES, Secrets Manager, estado Docker, Gateway health. Auto-refresh cada 3 s. |

**Cómo arrancarlo:**
```bash
./scripts/demo-aws/panel.sh
# Se abre automáticamente en http://127.0.0.1:8090
```

---

## 2. RabbitMQ Management UI
Interfaz oficial de RabbitMQ para inspeccionar colas, mensajes, exchanges y consumidores.

| URL | Credenciales | Descripción |
|-----|--------------|-------------|
| `http://127.0.0.1:15672` | `guest` / `guest` | Ver colas `contratos.events`, `cobranza.events`, `notificaciones.events`, mensajes en tránsito, tasa de consumo. |

---

## 3. API Gateway (Punto de Entrada Único)
Puerto publicado: **3000** (el script de demo lo cambia a **3100** automáticamente si 3000 está ocupado). Enruta a todos los microservicios. Valida JWT stateless y reenvía `INTERNO_TOKEN`.

### Health
| Método | URL | Descripción |
|--------|-----|-------------|
| `GET` | `http://127.0.0.1:3000/health` | `{"status":"ok","service":"gateway"}` |

### Auth (delegado a `auth-service`)
| Método | URL | Body / Params | Descripción |
|--------|-----|---------------|-------------|
| `POST` | `http://127.0.0.1:3000/auth/login` | `{"correo":"admin@netandes.pe","password":"DemoNetAndes_2026"}` | Devuelve `access_token` (JWT, 1 h) |
| `GET` | `http://127.0.0.1:3000/auth/perfil` | Header `Authorization: Bearer <token>` | Perfil del usuario autenticado |
| `GET` | `http://127.0.0.1:3000/roles` | Header `Authorization: Bearer <token>` (requiere `ADMIN`) | Lista de roles |

### Clientes (delegado a `clientes-service`)
| Método | URL | Descripción |
|--------|-----|-------------|
| `GET` | `http://127.0.0.1:3000/planes` | Lista planes (paginado) |
| `POST` | `http://127.0.0.1:3000/planes` | Crea plan (requiere `ADMIN`) |
| `GET` | `http://127.0.0.1:3000/clientes` | Lista clientes |
| `POST` | `http://127.0.0.1:3000/clientes` | Crea cliente |
| `GET` | `http://127.0.0.1:3000/contratos` | Lista contratos |
| `POST` | `http://127.0.0.1:3000/contratos` | Crea contrato |
| `PATCH` | `http://127.0.0.1:3000/contratos/:id/suspender` | Suspende contrato |
| `PATCH` | `http://127.0.0.1:3000/contratos/:id/activar` | Activa contrato |

### Cobranza (delegado a `cobranza-service`)
| Método | URL | Descripción |
|--------|-----|-------------|
| `POST` | `http://127.0.0.1:3000/cobros/generar` | Genera cobros mensuales (idempotente, `ADMIN`) |
| `GET` | `http://127.0.0.1:3000/cobros` | Lista cobros (filtros: `clienteId`, `estado`, `page`) |
| `POST` | `http://127.0.0.1:3000/pagos` | Registra pago (parcial/total, transaccional) |
| `GET` | `http://127.0.0.1:3000/pagos/cobro/:cobroId` | Historial de pagos de un cobro |
| `GET` | `http://127.0.0.1:3000/recordatorios` | Lista recordatorios |

### Notificaciones (delegado a `notificaciones-service`)
| Método | URL | Descripción |
|--------|-----|-------------|
| `GET` | `http://127.0.0.1:3000/notificaciones` | Lista notificaciones enviadas |
| `GET` | `http://127.0.0.1:3000/notificaciones/:id` | Detalle de notificación |

---

## 4. Microservicios Individuales (Acceso Directo Interno)
*Solo para debugging; en producción todo pasa por el Gateway.*

| Servicio | Puerto Interno | Puerto Publicado (Host) | Health Check |
|----------|----------------|-------------------------|--------------|
| `gateway-service` | 3000 | 3000 (3100 si está ocupado, en la demo) | `http://127.0.0.1:3000/health` |
| `auth-service` | 3002 | No publicado (solo red interna) | `http://127.0.0.1:3002/health` (solo si se publica o en dev nativo) |
| `clientes-service` | 3001 | No publicado (solo red interna) | `http://127.0.0.1:3001/health` (solo si se publica o en dev nativo) |
| `cobranza-service` | 3005 | No publicado (solo red interna) | `http://127.0.0.1:3005/health` (solo si se publica o en dev nativo) |
| `notificaciones-service` | 3003 | No publicado (solo red interna) | `http://127.0.0.1:3003/health` (solo si se publica o en dev nativo) |

---

## 5. AWS Emulator (LocalStack-like)
Simula **S3**, **SESv2** y **Secrets Manager**. **No tiene interfaz web**; sus APIs exigen firma **SigV4**.

| Endpoint | Puerto | Notas |
|----------|--------|-------|
| `https://127.0.0.1:9297` | 9297 | Al abrir en navegador devuelve `404 UnknownService` (esperado). Usar SDK/CLI firmado o el panel en **8090**. |

### Recursos creados en la demo
| Servicio | Recurso | Detalle |
|----------|---------|---------|
| **S3** | Bucket `netandes-comprobantes` | Prefijos: `comprobantes/pago-*.json`, `correos/recordatorio-*.json` |
| **SESv2** | Identidad `notificaciones@netandes.pe` | Verificada (`SUCCESS`) — remitente |
| **SESv2** | Identidad `profesor@netandes.pe` | Verificada (`SUCCESS`) — destinatario de prueba |
| **Secrets Manager** | Secreto `cobranza/demo/aws` | `{ "bucket": "...", "remitente": "...", "destinatario": "..." }` |

### Inspección por CLI (requiere credenciales del emulador)
```bash
# Variables de entorno que usa el panel y scripts
DIR_EMULADOR="$HOME/.aws/emulator/9297"
export AWS_ACCESS_KEY_ID=$(awk -F= '/aws_access_key_id/{gsub(/[[:space:]]/,"",$2);print $2;exit}' "$DIR_EMULADOR/emulator_credentials")
export AWS_SECRET_ACCESS_KEY=$(awk -F= '/aws_secret_access_key/{gsub(/[[:space:]]/,"",$2);print $2;exit}' "$DIR_EMULADOR/emulator_credentials")
export AWS_ENDPOINT_URL=https://127.0.0.1:9297
export AWS_CA_BUNDLE="$DIR_EMULADOR/ca.pem"
export NODE_EXTRA_CA_CERTS="$DIR_EMULADOR/ca.pem"
export AWS_REGION=us-east-1

# Ejemplos con AWS CLI (si está instalado)
aws --endpoint-url https://127.0.0.1:9297 --ca-bundle "$DIR_EMULADOR/ca.pem" s3 ls s3://netandes-comprobantes/
aws --endpoint-url https://127.0.0.1:9297 --ca-bundle "$DIR_EMULADOR/ca.pem" sesv2 list-email-identities
aws --endpoint-url https://127.0.0.1:9297 --ca-bundle "$DIR_EMULADOR/ca.pem" secretsmanager get-secret-value --secret-id cobranza/demo/aws
```

> **Nota:** El proyecto incluye scripts Node que encapsulan esto: `scripts/demo-aws/verificar.mjs`, `scripts/demo-aws/aprovisionar.mjs`, `scripts/demo-aws/flujo-demo.mjs`.

---

## 6. Base de Datos (PostgreSQL 16)
*5 bases lógicas en una misma instancia (puerto 5433).*

| Base Lógica | Propietario | Conexión (psql) |
|-------------|-------------|-----------------|
| `auth` | `auth-service` | `psql -h 127.0.0.1 -p 5433 -U postgres -d auth` |
| `clientes` | `clientes-service` | `psql -h 127.0.0.1 -p 5433 -U postgres -d clientes` |
| `cobranza_svc` | `cobranza-service` | `psql -h 127.0.0.1 -p 5433 -U postgres -d cobranza_svc` |
| `gateway` | `gateway-service` (solo `HealthCheck`) | `psql -h 127.0.0.1 -p 5433 -U postgres -d gateway` |

**Credenciales por defecto (docker-compose.yml):** `postgres` / `postgres`

---

## 7. Scripts de Demostración Completos (M8)

| Script | Propósito |
|--------|-----------|
| `./scripts/demo-aws/levantar.sh` | Levanta stack completo (Docker + Emulator + Provisiona AWS + Flujo demo) |
| `./scripts/demo-aws/detener.sh` | Para el stack sin borrar volúmenes |
| `./scripts/demo-aws/panel.sh` | Abre panel visual en `http://127.0.0.1:8090` |
| `./scripts/demo-aws/aprovisionar.mjs` | Crea bucket S3, identidades SES, secreto Secrets Manager |
| `./scripts/demo-aws/flujo-demo.mjs` | Crea plan → cliente → contrato → cobros → pago → recordatorios |
| `./scripts/demo-aws/verificar.mjs` | Lista objetos S3, identidades SES, secreto (evidencia final) |

---

## 8. Credenciales por Defecto (Demo Local)

| Componente | Usuario | Contraseña / Token |
|------------|---------|-------------------|
| **Admin API (JWT)** | `admin@netandes.pe` | `DemoNetAndes_2026` |
| **PostgreSQL** | `postgres` | `postgres` |
| **RabbitMQ Management** | `guest` | `guest` |
| **INTERNO_TOKEN** (servicio-a-servicio) | — | `demo_interno_token_para_emulador_32_caracteres` |
| **JWT_SECRET** | — | `demo_jwt_secret_para_emulador_de_32_caracteres` |

> Definidas en `.env.example` y cargadas por `levantar.sh` / `panel.sh` como *fallback* si no existen en `.env`.

---

## 9. Puertos Resumen (Host)

*En Docker solo se publica el gateway; los puertos de los microservicios son internos a la red de compose (accesibles en desarrollo nativo).*

| Puerto | Servicio | Protocolo |
|--------|----------|-----------|
| **3000** | API Gateway (3100 si 3000 está ocupado, en la demo) | HTTP |
| **3002** | Auth Service (interno) | HTTP |
| **3001** | Clientes Service (interno) | HTTP |
| **3005** | Cobranza Service (interno) | HTTP |
| **3003** | Notificaciones Service (interno) | HTTP |
| **5433** | PostgreSQL | TCP |
| **5672** | RabbitMQ (AMQP) | TCP |
| **15672** | RabbitMQ Management | HTTP |
| **9297** | AWS Emulator | HTTPS (autofirmado) |
| **8090** | Panel Demo (este doc) | HTTP |

---

## 10. Flujo Rápido de Prueba Manual (cURL)

```bash
# 1. Login → obtiene JWT
TOKEN=$(curl -s -X POST http://127.0.0.1:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"admin@netandes.pe","password":"DemoNetAndes_2026"}' | jq -r .access_token)

# 2. Crear plan (ADMIN)
curl -s -X POST http://127.0.0.1:3000/planes \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Fibra 100Mb","precioMensual":89.90}'

# 3. Crear cliente
curl -s -X POST http://127.0.0.1:3000/clientes \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Juan Pérez","correo":"juan@demo.pe","telefono":"999888777"}'

# 4. Crear contrato (activa evento ContratoActivado → cobranza)
curl -s -X POST http://127.0.0.1:3000/contratos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"clienteId":1,"planId":1,"fechaInicio":"2026-01-01"}'

# 5. Generar cobros del mes (idempotente)
curl -s -X POST http://127.0.0.1:3000/cobros/generar \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"anio":2026,"mes":1}'

# 6. Registrar pago (parcial o total)
curl -s -X POST http://127.0.0.1:3000/pagos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"cobroId":1,"monto":89.90,"metodo":"YAPE","referencia":"demo-123"}'

# 7. Ver recordatorios generados (cron diario o manual)
curl -s http://127.0.0.1:3000/recordatorios -H "Authorization: Bearer $TOKEN"

# 8. Ver evidencia en AWS Emulator (vía panel o script)
node scripts/demo-aws/verificar.mjs
```

---

## 11. Troubleshooting Rápido

| Síntoma | Causa Probable | Solución |
|---------|----------------|----------|
| `http://127.0.0.1:8090` no carga | Panel no iniciado | `./scripts/demo-aws/panel.sh` |
| `https://127.0.0.1:9297` da 404 | Normal: APIs AWS exigen SigV4 | Usar panel 8090 o scripts Node |
| Gateway 502/504 | Microservicio caído | `docker ps` → revisar salud; `docker logs <contenedor>` |
| JWT inválido / 401 | Token expirado (1 h) | Re-login en `/auth/login` |
| RabbitMQ UI no abre | Puerto 15672 no publicado | Verificar `docker-compose.yml` y `docker ps` |
| `docker compose` falla puertos | 3000/3100/5433/5672 ocupados | `lsof -i :PUERTO` y liberar |
| `prisma migrate deploy` falla | Esquema fuera de sync | `docker exec -it <app> npx prisma migrate deploy` |

---

> **Documento generado automáticamente** — Mantener sincronizado con `docker-compose.yml`, `infra/compose/docker-compose.demo.yml`, `.env.example` y scripts en `scripts/demo-aws/`.