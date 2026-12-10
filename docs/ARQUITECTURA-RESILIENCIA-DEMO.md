# Arquitectura, Resiliencia y Guía de Demostración — NetAndes Telecom

Documento de referencia técnica y guía práctica de pruebas para el sistema de cobranza ISP (**NetAndes Telecom**), orientado a su ejecución local estandarizada con **Docker Compose + AWS Emulator + Mailpit**.

---

## 1. Comandos de operación centralizada

Desde la raíz del repositorio:

```bash
# Levantar todo el stack + AWS Emulator + datos demo + Panel AWS (http://127.0.0.1:8090)
npm run demo:up

# Levantar todo limpio (solo usuario ADMIN, sin clientes ficticios)
npm run demo:up:limpio

# Ver estado de los contenedores
npm run demo:status

# Ver logs unificados
npm run demo:logs

# Detener el Panel AWS y todos los contenedores
npm run demo:down
```

Accesos principales:
- **Frontend SPA:** `http://localhost:8443`
- **Panel AWS Demo:** `http://127.0.0.1:8090`
- **API Gateway (`/health`):** `http://127.0.0.1:3100/health` (y vía proxy en `http://localhost:8443/api/health`)
- **Mailpit (bandeja SMTP):** `http://127.0.0.1:8025`
- **RabbitMQ Management:** `http://127.0.0.1:15672`
- **AWS Emulator:** `https://127.0.0.1:9297`

---

## 2. Plan realista de flujo de prueba (como en producción, desde 0)

Ejecutar todo desde el navegador en `http://localhost:8443` después de iniciar con `npm run demo:up:limpio`:

### Paso 1. Acceso y seguridad inicial (`Auth` + `Config`)
- Inicia sesión con `admin@netandes.pe`.
- En **Configuración → Seguridad**, activa **MFA (TOTP)** escaneando o ingresando el secreto en una app autenticadora y verifica que el siguiente inicio de sesión solicite el código de 6 dígitos.
- En **Configuración → Usuarios**, crea usuarios operativos reales (por ejemplo, un usuario `COBRANZA` y un `AUDITOR`) y verifica que cada rol solo vea sus módulos permitidos.

### Paso 2. Catálogo y altas (`Planes` + `Clientes`)
- En **Planes y contratos**, crea 2 planes reales (por ejemplo, *Fibra Hogar 100 Mbps — S/ 79.90* y *Fibra Pyme 300 Mbps — S/ 149.90*).
- En **Clientes**, registra 2–3 clientes con DNI/RUC y correo válido (para visualizar los correos en Mailpit `http://127.0.0.1:8025`), y asígnales contratos activos.
- Verifica en el backend que `clientes-service` publicó `ContratoActivado` vía RabbitMQ y `cobranza-service` creó su copia local del contrato.

### Paso 3. Ciclo de facturación (`Cobros y pagos`)
- Genera los cobros mensuales del periodo actual. Vuelve a presionar generar para demostrar **idempotencia** (no duplica cobros existentes).
- Registra un **pago parcial** en un cobro y un **pago total** en otro (intenta pagar de más para comprobar que el sistema rechaza el exceso).
- Al registrar el pago, `cobranza-service` emite `PagoRegistrado` → `notificaciones-service` guarda el comprobante en **S3 emulado** y envía correo por **SESv2 / Mailpit**.

### Paso 4. Recordatorios y reportes (`Recordatorios` + `Reportes y auditoría`)
- En **Recordatorios**, configura los días de anticipación y ejecuta la generación/envío de recordatorios pendientes.
- En **Reportes y auditoría**, valida los totales reales recaudados vs. pendientes, exporta el CSV y revisa la bitácora de auditoría (`gateway` registra `POST/PUT/DELETE` con usuario, ruta, estado y `correlationId`).

---

## 3. Documentación de Arquitectura y Resiliencia

### A. Estado actual del proyecto (Resumen)
Sistema de cobranza para ISP (**NetAndes Telecom**) migrado de monolito a arquitectura de microservicios orientada a eventos. Cuenta con:
- Frontend SPA monolítico (`apps/web`, React 19 + Vite + Tailwind v4).
- API Gateway (`gateway-service`).
- 4 microservicios de dominio (`auth-service`, `clientes-service`, `cobranza-service`, `notificaciones-service`).
- PostgreSQL 16 con bases lógicas aisladas por servicio.
- RabbitMQ para mensajería asíncrona.
- Logs estructurados (`nestjs-pino`), pruebas unitarias/e2e con Vitest y demo local con **AWS Emulator** (S3, SESv2, Secrets Manager) + **Mailpit**.

### B. Arquitectura Empresarial
- **Propósito de negocio:** Reemplazar planillas Excel en la gestión de suscripciones ISP: catálogo de planes, altas de clientes/contratos, emisión mensual de cobros, recaudación de pagos (totales/parciales), cobranza preventiva (recordatorios) y trazabilidad contable/auditoría.
- **Capacidades del negocio:**
  - **Comercial:** Gestión de planes, clientes y ciclo de vida de contratos (`ACTIVO`, `SUSPENDIDO`).
  - **Financiera / Cobranza:** Generación masiva idempotente de deuda, control de saldos y pagos transaccionales.
  - **Comunicaciones:** Notificaciones desacopladas por eventos (comprobantes de pago y recordatorios de vencimiento).
  - **Gobierno y Cumplimiento:** Segregación de funciones por roles (`ADMIN`, `COBRANZA`, `ATENCION`, `GERENCIA`, `AUDITOR`) y bitácora de auditoría.

### C. Arquitectura de Aplicaciones
- **Frontend (Monolito SPA — `apps/web`):** React 19 + TypeScript servido por `servidor.mjs` (puerto `8443`), que además actúa como *BFF / reverse proxy* bajo `/api/*` hacia el gateway para mantener mismo origen.
- **API Gateway (`gateway-service`, puerto `3000`):** Punto único de entrada. Enruta `/auth`, `/roles`, `/planes`, `/clientes`, `/contratos`, `/cobros`, `/pagos`, `/recordatorios`, `/notificaciones` y `/auditoria`.
- **Microservicios (NestJS 12 ESM + Prisma 7):**
  - `auth-service` (`3002`): Identidad, contraseñas (`scrypt`), JWT, MFA TOTP, recuperación de contraseña y gestión de usuarios.
  - `clientes-service` (`3001`): Dueño de planes, clientes y contratos. Publica `ContratoActivado`, `ContratoActualizado` y `ContratoSuspendido`.
  - `cobranza-service` (`3005`): Dueño de cobros, pagos y configuración de recordatorios. Mantiene copia local de contratos sincronizada por eventos.
  - `notificaciones-service` (`3003`): Consumidor RabbitMQ (`exchange: cobranza`, `queue: notificaciones`) que persiste recordatorios y, en modo demo AWS, sube comprobantes a S3 y envía correos vía SESv2/Mailpit.

### D. Arquitectura de Seguridad
- **Autenticación y Sesión:** JWT firmado (`JWT_SECRET`) transmitido en cookie **`HttpOnly`**, `SameSite=Lax` (`netandes_token`) sobre mismo origen (`/api`), evitando exposición en `localStorage` frente a XSS. El gateway traduce la cookie a `Authorization: Bearer` hacia los microservicios.
- **MFA:** Autenticación multifactor TOTP (`otpauth` / verificación de 6 dígitos) en `auth-service`.
- **Autorización (RBAC):** Guards globales stateless en gateway y servicios (`@Public()` para rutas abiertas, `@Roles(...)` por endpoint).
- **Comunicación interna:** Rutas `/interno/*` protegidas con cabecera `x-interno-token` (`INTERNO_TOKEN`).
- **Hardening HTTP:** Cabeceras de seguridad en `apps/web/servidor.mjs` (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`), CORS restringido a orígenes configurados en el gateway y `x-powered-by` deshabilitado.
- **Trazabilidad:** Interceptor global de auditoría en `gateway-service` + `x-correlation-id` propagado entre servicios.

### E. Arquitectura de Infraestructura TI
- **Contenerización:** Docker + Docker Compose (`docker-compose.yml` + overlay `infra/compose/docker-compose.demo.yml`) con imágenes Alpine multi-stage (`node:22-alpine`).
- **Persistencia:** 1 instancia PostgreSQL 16 con 5 bases lógicas aisladas (`auth`, `clientes`, `cobranza_svc`, `notificaciones`, `gateway`), respetando el patrón *Database per Service*.
- **Mensajería:** RabbitMQ 3 (`management` habilitado) con exchange tipo `topic` (`cobranza`), colas durables y Dead Letter Queue (`notificaciones.dlq`).
- **Servicios Cloud Emulados (Demo local):** `aws-emulator` (S3 para comprobantes, SESv2 y Secrets Manager) y `mailpit` (servidor SMTP/bandeja web en `8025`).
- **Despliegue Productivo Objetivo:** Railway (un servicio por app desde la raíz del monorepo, `prisma migrate deploy` automático al iniciar) con `HEALTHCHECK` en cada contenedor.

### F. Estrategias de Resiliencia y Tolerancia a Fallos configuradas
1. **Reintentos con Backoff Exponencial + Timeouts (`gateway-service`):** `ProxyHttpService` aplica `AbortSignal.timeout(5000)` y hasta 2 reintentos (`100 ms`, `200 ms`) solo ante errores `5xx`, `429` o caídas de red (nunca reintenta `4xx`). Si el microservicio no responde, devuelve `503 Service Unavailable` controlado en lugar de colgar el hilo.
2. **Desacoplamiento y Replicación Local de Datos (`cobranza-service`):** `cobranza-service` mantiene su propia tabla `Contrato` sincronizada por eventos RabbitMQ y usa `AbortSignal.timeout(1500)` al consultar `clientes-service`. Si `clientes-service` cae, `cobranza-service` puede seguir generando cobros y registrando pagos sin bloquearse.
3. **Dead Letter Queue (DLQ) + Consumo Manual (`notificaciones-service`):** RabbitMQ está configurado con `noAck: false`, `nackOnInternalError: true` y `x-dead-letter-exchange: notificaciones.dlq.exchange`. Si un evento falla al procesarse, no se pierde: pasa a `notificaciones.dlq` para inspección o reproceso.
4. **Idempotencia:**
   - *Mensajería:* `EventoProcesado` (por UUID del evento) en `cobranza_svc` y `notificaciones` evita procesar dos veces el mismo mensaje ante reentregas de RabbitMQ.
   - *Negocio:* Generación mensual de cobros y recordatorios idempotente (no duplica si ya existen para el periodo).
5. **Degradación Elegante (`aws-demo.service.ts`):** Si S3, SESv2 o Secrets Manager fallan en el emulador, el error se registra pero **no tumba** el consumidor de `PagoRegistrado` ni provoca bucles infinitos de fallo.
6. **Healthchecks:** Todos los servicios exponen `/health` y tienen `HEALTHCHECK` en su `Dockerfile` para reinicio automático por el orquestador.

> **Nota de transparencia técnica:** A escala enterprise quedarían por incorporar un *Circuit Breaker* formal (p. ej. Opossum) y réplicas multi-instancia detrás de un balanceador/auto-scaling; en esta arquitectura ya están implementados timeouts, retries con backoff exponencial, DLQ, idempotencia, replicación eventual y degradación elegante.

---

## 4. Guion de pruebas de resiliencia y comandos exactos para la exposición

Abre dos terminales: una para ejecutar comandos y otra para observar los logs en vivo (`npm run demo:logs`).

### Paso 0 — Línea base (sistema saludable)
```bash
npm run demo:status
curl -s http://localhost:8443/api/health
```
Explica la arquitectura: Frontend (`8443`) → Proxy `/api` → Gateway (`3000`) → Microservicios → PostgreSQL (5 bases) + RabbitMQ + AWS Emulator.

### Paso 1 — Chaos Engineering (apagar un microservicio)
Apaga `clientes-service` mientras el sistema está operando:
```bash
docker stop cobranza-isp-clientes-1
```
En el navegador (`http://localhost:8443`):
1. Al entrar a **Clientes**, el gateway reintenta 3 veces (con backoff `100 ms`, `200 ms`) y responde limpiamente `503` sin caer ni tumbar los demás módulos.
2. En **Cobros y pagos**, todo sigue funcionando porque `cobranza-service` tiene su **copia local de contratos**.

Recuperación:
```bash
docker start cobranza-isp-clientes-1
```

### Paso 2 — Resiliencia asíncrona (caída de `notificaciones` sin pérdida de mensajes)
Apaga `notificaciones-service` y registra un pago desde el frontend:
```bash
docker stop cobranza-isp-notificaciones-1
```
- El pago se guarda igual (`cobranza-service` no depende síncronamente de `notificaciones-service`) y el evento `PagoRegistrado` queda encolado en RabbitMQ (`http://127.0.0.1:15672`).
- Levanta de nuevo notificaciones y revisa sus logs:
```bash
docker start cobranza-isp-notificaciones-1
docker logs --tail 20 cobranza-isp-notificaciones-1
```
Apenas arranca, consume el mensaje pendiente, sube el comprobante a S3 emulado y envía el correo a Mailpit (`http://127.0.0.1:8025`).

### Paso 3 — Inyección de fallos (dependencia AWS + Dead Letter Queue)
1. **Caída de dependencia externa (AWS Emulator):**
```bash
docker stop cobranza-isp-aws-emulator-1
```
Registra otro pago en el frontend y observa los logs:
```bash
docker logs --tail 25 cobranza-isp-notificaciones-1
```
Demuestra **degradación elegante**: el pago y la notificación en base de datos no se rompen aunque S3/SES caigan. Luego reactiva:
```bash
docker start cobranza-isp-aws-emulator-1
```
2. **Inyección de mensaje corrupto para probar la Dead Letter Queue (DLQ):**
Publica un mensaje inválido desde RabbitMQ (`http://127.0.0.1:15672` → Exchanges → `cobranza` → Publish message con routing key `pago.registrado` y payload `{}`), y verifica las colas:
```bash
docker exec cobranza-isp-rabbitmq-1 rabbitmqctl list_queues name messages messages_ready
```
`notificaciones-service` rechaza el mensaje (`nack`) y RabbitMQ lo mueve automáticamente a `notificaciones.dlq` sin perderlo ni bloquear la cola principal.

### Paso 4 — Prueba de estrés / carga
Mide cómo responde el gateway ante concurrencia sostenida sin caer:
```bash
# Opción A: con ApacheBench (ab)
ab -n 300 -c 30 http://localhost:8443/api/health

# Opción B: con xargs + curl (sin instalar herramientas extra)
seq 1 150 | xargs -P 20 -I{} curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8443/api/health | sort | uniq -c
```
