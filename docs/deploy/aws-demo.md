# Demo local con AWS Emulator

Esta demo muestra el sistema de cobranza **como si estuviera desplegado**, sin una cuenta
de AWS y sin modificar la arquitectura real del proyecto. Usa
[AWS Emulator](https://github.com/aws/aws-emulator), que emula las APIs de AWS en la
máquina local.

## Qué es real y qué es emulado

| Componente | En la demo |
|---|---|
| gateway, auth, clientes, cobranza, notificaciones | Contenedores reales del proyecto |
| PostgreSQL 16 | Contenedor real (no se usa RDS) |
| RabbitMQ | Contenedor real |
| S3, SESv2, Secrets Manager | **Emulados** por AWS Emulator en `https://127.0.0.1:9297` |
| RDS, ECS | No se usan: el emulador solo expone su API de control, no ejecuta bases ni contenedores |

La integración con AWS está **acotada a `notificaciones-service`** y solo se activa con
`DEMO_AWS=true` (definido en `infra/compose/docker-compose.demo.yml`). Con el flag apagado, el servicio
mantiene el comportamiento simulado y no crea clientes de AWS.

```mermaid
flowchart LR
  U[Profesor] --> G[gateway :3000]
  G --> A[auth-service]
  G --> C[clientes-service]
  G --> CO[cobranza-service]
  G --> N[notificaciones-service]
  C -. eventos .-> R[(RabbitMQ)]
  CO -. eventos .-> R
  R -. eventos .-> N
  N -->|SESv2 / S3 / Secrets Manager| E[AWS Emulator :9297]
  A & C & CO & N --> DB[(PostgreSQL)]
```

## Requisitos

- Docker con Compose v2.
- Node.js 22 (solo para los scripts de la demo).
- Un archivo `.env` con `DB_PASSWORD` (el resto tiene valores por defecto en Compose).
- Puerto `9297` libre para el emulador y `3000` para el gateway.

## Inicio rápido

```bash
./scripts/demo-aws/levantar.sh
```

El script:

1. Construye la imagen del emulador desde el RPM oficial (la primera vez tarda).
2. Arranca el emulador con la **telemetría apagada**.
3. Crea el bucket S3, las identidades SES (remitente y destinatario) y el secreto en el emulador.
4. Levanta los servicios reales (sin el monolito legado `api`; el gateway es la entrada).
5. Ejecuta el flujo: login → plan → cliente → contrato → cobro → pago → recordatorio.
6. Muestra la evidencia guardada en S3 y el estado del emulador.

Si el puerto `3000` está ocupado por otro proyecto, el script publica el gateway en
`3100` automáticamente e imprime la URL elegida.

Al final imprime algo similar a:

```text
Flujo completado. Evidencia:
- Comprobante: s3://netandes-comprobantes/comprobantes/pago-3.json
- Correo:      s3://netandes-comprobantes/correos/recordatorio-5.json
- Cobro pagado: 1; cobro con recordatorio: 2
```

## Qué hace la integración

- **SESv2**: `notificaciones-service` envía los recordatorios por correo al destinatario
  configurado. El `messageId` queda en la columna `detalle` del recordatorio. El emulador
  exige verificar remitente y destinatario, así que el aprovisionamiento crea ambas
  identidades.
- **S3**: se guarda una copia JSON de cada correo (`correos/recordatorio-*.json`) y un
  comprobante por cada pago (`comprobantes/pago-*.json`).
- **Secrets Manager**: al primer envío se lee el secreto `cobranza/demo/aws`, que contiene
  el bucket y las direcciones de correo. Si no existe, se usan variables de entorno.

El correo se envía a `DEMO_EMAIL_TO` (por defecto `profesor@netandes.pe`), porque el
evento `RecordatorioRequerido` no incluye datos personales del cliente. El emulador no
expone un buzón visible: la evidencia es el `messageId` y la copia en S3.

## Credenciales de la demo

Si el `.env` no define `ADMIN_CORREO` ni `ADMIN_PASSWORD`, el script usa:

- Correo: `admin@netandes.pe`
- Contraseña: `DemoNetAndes_2026`

Son credenciales **solo para la demo local**, no secretos reales. Si tu base ya tiene un
administrador con otras credenciales, define `ADMIN_CORREO` y `ADMIN_PASSWORD` en `.env`
con las existentes, o recrea la base con `docker compose ... down -v` (destructivo).

## Variables de la demo

Se pueden ajustar en `.env` o en el entorno antes de ejecutar:

| Variable | Valor por defecto |
|---|---|
| `DEMO_S3_BUCKET` | `netandes-comprobantes` |
| `DEMO_SES_FROM` | `notificaciones@netandes.pe` |
| `DEMO_EMAIL_TO` | `profesor@netandes.pe` |
| `DEMO_SECRET_ID` | `cobranza/demo/aws` |
| `GATEWAY_URL` | `http://127.0.0.1:3000` (solo scripts) |

## Seguridad y límites

- No se usan credenciales reales de AWS ni se necesita cuenta.
- La telemetría del emulador está apagada (`--telemetry off`).
- El certificado del emulador es autofirmado y está emitido para `127.0.0.1`. Por eso el
  contenedor de `notificaciones` usa `NODE_TLS_REJECT_UNAUTHORIZED=0` **solo en esta demo**;
  los scripts del host confían en el certificado generado por el emulador.
- El emulador no es para producción ni para probar seguridad.
- RDS y ECS no se usan porque el emulador no ejecuta la base ni los contenedores.

## Detener la demo

```bash
./scripts/demo-aws/detener.sh
```

Conserva los volúmenes (base de datos y RabbitMQ) para la próxima ejecución. Si quieres
borrar también los datos, usa `down -v` a mano; es destructivo.

## Solución de problemas

- **El emulador no arranca**: revisa que el puerto `9297` esté libre y que la descarga del
  RPM funcione. En equipos ARM cambia `x86_64` por `aarch64` en
  `infra/docker/aws-emulator/Dockerfile`.
- **El emulador se reinició**: las credenciales y los recursos emulados son efímeros.
  Vuelve a ejecutar `levantar.sh`; el aprovisionamiento es idempotente.
- **Login falla**: el administrador de la base no coincide con `ADMIN_CORREO` /
  `ADMIN_PASSWORD` (ver la sección de credenciales).
- **No aparecen objetos en S3**: revisa los logs de `notificaciones`; si el emulador estaba
  apagado, el recordatorio queda como `FALLIDO` y el pago no se revierte (la subida es
  best-effort).
- **Puerto 3000 ocupado**: el script usa `3100` automáticamente. Si prefieres otro, define
  `GATEWAY_PORT` (y opcionalmente `GATEWAY_URL`) antes de ejecutarlo.

## Archivos de la demo

- `infra/docker/aws-emulator/Dockerfile`: imagen local del emulador.
- `infra/compose/docker-compose.demo.yml`: overlay con el emulador y las variables de `notificaciones`.
- `scripts/demo-aws/aprovisionar.mjs`: crea S3, SES y Secrets Manager.
- `scripts/demo-aws/flujo-demo.mjs`: recorre el flujo de negocio.
- `scripts/demo-aws/verificar.mjs`: lista y muestra la evidencia.
- `scripts/demo-aws/levantar.sh` y `detener.sh`: orquestación.
