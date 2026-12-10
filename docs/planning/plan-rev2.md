# PLAN-REV2 — Migración a microservicios (NetAndes Telecom)

Estado: EN PROCESO — migración por fases · versión 1 · 2026-12-01
Tipo/etapa: Migración de monolito modular a microservicios con patrón "estrangulador" ·
El PLAN.md original es de solo lectura; PLAN-REV2.md reemplaza las decisiones de arquitectura:
monolito modular → microservicios

## 0. Decisión y autorización
Decisión del usuario [PENDING APRUEBO MICROSERVICIOS]: migrar el sistema de cobranza a microservicios
(opción C), porque el docente exige emplear la mayor cantidad posible de las tecnologías del curso
(contenedores, servicios gestionados, mensajería, API gateway, observabilidad, CI/CD).
No se ejecuta ninguna fase hasta recibir APRUEBO MICROSERVICIOS en una sesión nueva.

## 1. Justificación (para el informe y la exposición; sé honesto con las contrapartidas)

A favor, en este caso:

Picos asimétricos: la cobranza se concentra al generar los cobros del mes; notificaciones tiene
ráfagas de envío; autenticación es constante. Cada servicio puede escalar por separado con
contenedores serverless (ECS Fargate en AWS).
Aislamiento de fallos: si el correo falla, no se detiene el registro de pagos.
Aislamiento de seguridad: autenticación y datos personales quedan en servicios y bases de datos
separados, con credenciales de mínimo privilegio por servicio.
Despliegue independiente y propiedad clara: 3 integrantes, 4 dominios; cada uno puede liberar
sin tocar el resto.
Valor académico: demuestra contenedores, mensajería, gateway, observabilidad y CI/CD con una
arquitectura de referencia en nube.

Contrapartidas (decláralas, no las ocultes):

La guía de ingeniería indica que un monolito modular suele ser lo correcto a esta escala
(≈1 800 clientes, 3 personas). Esta migración se elige por requisito del curso y por los picos
de facturación, no porque el negocio lo exija hoy.
Añade latencia, consistencia eventual, más pruebas, más observabilidad y más costo (más
contenedores en Railway).
Mitigación: migración por fases con el monolito funcionando hasta verificar cada extracción,
bases separadas pero en una sola instancia PostgreSQL, y un monorepo.

## 2. Arquitectura objetivo [PROPUESTO salvo lo marcado]

| Servicio | Responsabilidad | Datos propios |
|---|---|---|
| gateway | Entrada única HTTPS, validación del JWT, límite de peticiones, enrutamiento, ID de correlación | ninguno |
| auth-service | Usuarios, roles, login, emisión de JWT | auth_db |
| clientes-service | Planes, clientes, contratos | clientes_db |
| cobranza-service | Cobros, pagos, tareas programadas (generación mensual, vencidos) | cobranza_db (+ copia local de contratos activos) |
| notificaciones-service | Recordatorios y envío de correo | notificaciones_db |
| Broker de mensajes | Eventos entre servicios | — |

| Arquitectura clave |
|---|
| - Una base por servicio, una sola instancia PostgreSQL con bases lógicas y un usuario distinto por servicio con permisos solo sobre la suya [PROPUESTO por costo; en AWS serían instancias o clústeres RDS separados]. Ningún servicio lee tablas de otro.
- Pagos viven junto con cobros en cobranza-service para evitar transacciones distribuidas en el flujo de dinero.
- Repositorio: monorepo con un Dockerfile por servicio y un docker-compose.yml que levante todo localmente (reutiliza los puertos configurables API_PORT/DB_HOST_PORT).
- Comunicación: síncrona (HTTP) solo por el gateway y para consultas internas puntuales; asíncrona por eventos para el resto.
- Equivalencias de referencia: gateway ≈ Amazon API Gateway/ALB; servicios ≈ ECS Fargate; broker ≈ Amazon MQ (RabbitMQ) o SQS/SNS; bases ≈ RDS; correo ≈ SES.

| Decisiones abiertas [PREGUNTA ABIERTA, verifícalas en la documentación oficial y propónmelas con ventajas y desventajas antes de instalar] |
|---|
| - broker (recomendación inicial: RabbitMQ)
- transporte de @nestjs/microservices
- si el gateway es una app NestJS (recomendado por simplicidad) u otro producto |

## 3. Contratos de eventos y consistencia

| Sobre de evento | id (UUID), tipo, version, ocurridoEn (UTC), correlationId y datos. Sin datos personales innecesarios (nunca DNI ni correo dentro de los eventos). |
|---|
| Eventos mínimos [PROPUESTO]: |
| - ContratoActivado, ContratoActualizado, ContratoSuspendido (clientes → cobranza) |
| - CobroGenerado, CobroVencido, PagoRegistrado (cobranza → notificaciones) |
| - RecordatorioRequerido (cobranza → notificaciones) |
| Notificaciones obtiene el contacto del cliente consultando a clientes-service por API interna al momento de enviar, con reintentos. Así los eventos no llevan datos personales. |
| Patrones obligatorios: outbox (el evento se guarda en la misma transacción que el cambio), consumidores idempotentes (tabla de eventos procesados), reintentos con espera creciente y dead-letter queue. |
| Cobranza es autónoma: genera cobros desde su copia local de contratos, mantenida por eventos; no depende de que clientes-service esté arriba. |

## 4. Seguridad entre servicios [PROPUESTO]

| JWT emitido por auth-service, validado en el gateway y en cada servicio (alg, iss, aud, exp; vida corta; secreto o claves por variables de entorno, sin valores por defecto). |
|---|
| Autorización por objeto en cada servicio, no solo en el gateway. Denegar por defecto; solo /health y el login son públicos. |
| Servicios internos sin puertos públicos: solo el gateway se expone. Autenticación entre servicios con token de servicio de vida corta [verifica el mecanismo con la documentación]. |
| Credenciales de base de datos por servicio; secretos solo en variables de entorno y .env.example. |
| Registro de auditoría local por servicio; los logs no llevan datos personales. |

## 5. Fases (patrón "estrangulador": el monolito sigue funcionando hasta verificar cada extracción)

| Cada fase es un slice del prompt maestro: rama feature/mN-..., commits locales, pruebas, entrada en BUILD-LOG.md, y reversión documentada antes de empezar. |
|---|
| **Fase** | **Entrega** | **Aceptación mínima** |
| M0 Preparación | Monorepo, pruebas de caracterización del monolito actual, respaldo de la base, comprobación del estado real (¿qué slices existen y funcionan?) | Pruebas del monolito en verde; respaldo restaurado en base de prueba |
| M1 Broker + notificaciones | Broker en Compose, notificaciones-service (consume eventos, envío simulado por defecto, reintentos, DLQ) | Un evento de prueba produce un recordatorio sin duplicados |
| M2 Auth | auth-service y validación de JWT en el monolito | Login igual que antes; 401 y 403 verificados |
| M3 Clientes | clientes-service con datos copiados (no movidos) y eventos de contratos | Misma API de clientes y planes; datos coinciden |
| M4 Cobranza | cobranza-service (cobros, pagos, tareas programadas, copia local de contratos); se retira el monolito solo tras tu confirmación | Generación idempotente, pago concurrente seguro, cifras iguales al monolito |
| M5 Gateway y contratos | gateway, OpenAPI por servicio, pruebas de contrato entre servicios | Única entrada pública; contratos verificados |
| M6 Calidad y observabilidad | Logs estructurados con correlación, health liveness/readiness por servicio, CI (lint, pruebas, build, audit), análisis de código y de imágenes | CI bloquea con fallos; traza de punta a punta de un cobro |
| M8 Cierre documental | Completa los documentos D del Anexo B (informe de pruebas, riesgos, trazabilidad, runbooks, DR/BCP, acta de aceptación, lecciones aprendidas) y cierra docs/MATRIZ-BUENAS-PRACTICAS.md | Cada fila del Anexo B con estado y enlace a la evidencia |
| M7 Railway | Solo si lo pido. Un servicio Railway por contenedor, límites de gasto, prueba de restauración documentada | /health público por el gateway; respaldo restaurado |

## 6. Buenas prácticas de ingeniería: matriz completa (Anexo B)

*Véase docs/MATRIZ-BUENAS-PRACTICAS.md para la tabla completa con columnas Estado (PENDIENTE / HECHO / NO CUMPLIDO) y Enlace a la evidencia. Esta matriz cubre todos los puntos 🔴 y 🟡 de la "Guía integral de un proyecto de ingeniería de software" del usuario (secciones 1 a 17). Decisión: A = aplica completo · R = aplica de forma reducida (se explica cómo) · N = no aplica, con motivo. Los puntos 🟢 quedan como N justificado. Fase: M0 a M6 y M8 son las fases de la sección 5. D = documento transversal que se crea en M0 y se actualiza en cada fase, y se cierra en M8.*

## 7. Riesgos y reglas especiales

| Coste en Railway: cada contenedor y el broker consumen crédito. Configura límites de gasto antes de M7. |
|---|
| Consistencia eventual: documenta qué puede verse desfasado (por ejemplo, un contrato nuevo tarda segundos en llegar a cobranza). |
| Migración de datos: siempre copiar, verificar y solo entonces cortar. Haz respaldo antes de cada corte y define cómo volver atrás. |
| No sobre-fragmentes: si una fase demuestra que un límite de servicio es incorrecto, detente y vuelve a mí con evidencia y opciones; no lo rediseñes en silencio. |
| Tras 2 intentos fallidos del mismo problema, para y reporta (regla A5). |