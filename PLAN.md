# PLAN — Cobranza ISP (NetAndes Telecom, caso de estudio)
Estado del plan: BORRADOR — pendiente de aprobación explícita del usuario (palabra APRUEBO) · Revisión 1 · 2026-11-25
Tipo/etapa: API backend (monolito modular) · MVP en desarrollo (slice 0 hecho)

Leyenda: [APROBADO] = decidido por el usuario · [PROPUESTO] = recomendación pendiente de aprobación (BUILD no debe tratarlo como decidido) · [SUPUESTO] · [PREGUNTA ABIERTA] · [NO VERIFICADO] · [NO APLICA]

## 1. Problema y alcance
NetAndes Telecom (ISP ficticio, ~1 800 clientes, 15 personas, Lima Norte) cobra mensualidades de internet en Excel: cobros a destiempo, pagos sin registrar, errores de fórmulas, sin respaldos ni trazabilidad. Se construye un sistema de cobranza que centraliza datos, automatiza el ciclo de cobro y controla accesos.
- Usuarios: personal de cobranza, administración, gerencia (solo lectura) y auditoría.
- Fuera de alcance del MVP [APROBADO]: facturación electrónica SUNAT (los "recibos" son internos), pasarela de pagos, aplicación móvil, interfaz web (solo API), MFA, multi-región/alta disponibilidad.
- Éxito: ciclo completo clientes → contratos → cobros → pagos → recordatorios funcionando con pruebas, en Docker local, y listo para desplegar en Railway.

## 2. Requisitos
Funcionales (cada uno con criterios observables):
- RF-01 Modelo de datos relacional con migración (slice 1). Aceptación: `prisma migrate` aplica sobre una BD vacía; restricciones únicas y relaciones probadas.
- RF-02 CRUD de planes y clientes con validación (slice 2). Aceptación: DNI/RUC único; entradas inválidas → 400; duplicado → 409; no hay borrado físico (se inactiva).
- RF-03 Contratos mínimos (alta, consulta, cambio de estado) [PROPUESTO: incluido porque el slice 3 depende de él].
- RF-04 Generación mensual automática de cobros (slice 3). Aceptación: ejecutar dos veces el mismo periodo no duplica cobros; contratos inactivos se omiten; vencimiento calculado según `diaVencimiento` (meses cortos manejados).
- RF-05 Registro de pagos y estado del cobro (slice 4). Aceptación: pagos parciales y totales actualizan el estado; un pago que excede el saldo se rechaza (422); dos pagos simultáneos no corrompen el saldo.
- RF-06 Login JWT y roles (slice 5). Aceptación: sin token → 401; rol sin permiso → 403; `/health` y login son públicos; todo lo demás protegido por defecto.
- RF-07 Recordatorios por correo (slice 6). Aceptación: se registran en la tabla Recordatorio; no se envía dos veces el mismo tipo para el mismo cobro.
- RF-08 Despliegue en Railway (slice 7). Aceptación: URL pública con `/health` en 200, migraciones aplicadas, variables sin secretos en el repositorio.
No funcionales:
- RNF-01 Seguridad: sin secretos en el repo; validación de toda entrada; denegar por defecto; hash de contraseñas.
- RNF-02 Pruebas: cada slice con pruebas unitarias y/o e2e; `lint`, `build` y pruebas en verde antes de cada commit.
- RNF-03 Idempotencia en generación de cobros y recordatorios.
- RNF-04 Datos personales (Ley 29733): no registrar DNI/RUC/correo/teléfono en logs; Gerencia ve datos enmascarados.
- RNF-05 Trazabilidad: tabla de auditoría para cambios sensibles (pagos, cambios de estado, usuarios).

## 3. Arquitectura
- Un solo servicio NestJS 12 (ESM, Vitest) + PostgreSQL 16, módulos: `salud`, `planes`, `clientes`, `contratos`, `cobros`, `pagos`, `auth`, `recordatorios`, `auditoria` [APROBADO el monolito modular].
- Tareas programadas con `@nestjs/schedule` dentro del mismo proceso [APROBADO]; zona horaria `America/Lima`.
- Persistencia: **Prisma** [APROBADO]. Dinero en `Decimal(10,2)`, nunca `Float`.
- Contenedores: `Dockerfile` multi-etapa y `docker-compose.yml` (db + api) ya existen (slice 0). Puertos publicados en mi máquina configurables: `API_PORT` y `DB_HOST_PORT` (por defecto 3000 y 5433, mis puertos 3000/3001 estaban ocupados).
- Modelo de datos [PROPUESTO] (basado en el informe del curso):
  - Plan(id, nombre, velocidadMbps, precioMensual, activo)
  - Cliente(id, tipoDocumento, documento ÚNICO, nombres, direccion, telefono, correo, consentimientoDatos, activo)
  - Contrato(id, clienteId, planId, fechaAlta, diaVencimiento 1–31, estado)
  - Cobro(id, contratoId, periodo "AAAA-MM", monto, fechaEmision, fechaVencimiento, estado) — ÚNICO(contratoId, periodo)
  - Pago(id, cobroId, fecha, monto, medioPago, referencia, usuarioId)
  - Recordatorio(id, cobroId, tipo, canal, fechaEnvio, resultado) — ÚNICO(cobroId, tipo)
  - Usuario(id, nombre, correo ÚNICO, hashContrasena, rol, activo) · Auditoria(id, usuarioId, accion, entidad, entidadId, fechaHora)
  - Estados de cobro: PENDIENTE, PARCIAL, PAGADO, VENCIDO, ANULADO.

## 4. Integraciones
| Servicio | Propósito | Autenticación | Costo/límite | Fallo |
|---|---|---|---|---|
| Correo (proveedor sin definir) | Recordatorios | Credenciales por entorno | [PREGUNTA ABIERTA] | Registrar resultado y reintentar; el sistema no se cae |
| Railway | Hosting + Postgres | Cuenta Railway (la inicia el usuario) | Crédito de prueba; verificar precios vigentes | — |

## 5. DevOps y entrega
- Git: ramas `feature/slice-N-...`, commits pequeños, sin secretos, sin push sin permiso [APROBADO].
- Local: `docker compose up --build`. Pruebas de BD contra el Postgres del Compose (`127.0.0.1:${DB_HOST_PORT}`).
- Nota observada: `npm 10` falla al resolver dependencias *peer* de Vitest en este proyecto (`edgesOut`); el `package-lock.json` existente se creó con npm 11. Si `npm install` falla así, usar `npx npm@11 install`. `npm ci` (Docker) funciona.
- Railway [APROBADO como destino; detalles PROPUESTOS]: Postgres gestionado de Railway; variable `DATABASE_URL` por referencia; `PORT` lo inyecta Railway; comando previo al despliegue `prisma migrate deploy`; *health check* en `/health`; límite de gasto configurado. [NO VERIFICADO] respaldos y restauración de Railway: consultar su documentación oficial. **Brecha frente al informe**: RPO ≤ 15 min / RTO ≤ 4 h (RDS) podría no cumplirse con Railway; documentarlo y hacer una prueba de restauración.
- Rollback: migraciones nuevas solo hacia adelante; antes de cada migración documentar cómo revertir (migración inversa o restaurar respaldo); en Railway, volver al despliegue anterior.
- CI/CD: [PREGUNTA ABIERTA, no bloqueante] no hay CI definido; sugerencia posterior: GitHub Actions con lint + pruebas + build.

## 6. Seguridad y distribución
- Activos: datos personales de clientes, historial de cobros y pagos, credenciales.
- Fronteras de confianza: Internet → API; API → BD; API → proveedor de correo.
- Controles: JWT (secreto por entorno, sin valor por defecto, expiración corta), hash de contraseñas con algoritmo moderno [PROPUESTO: argon2 o bcrypt; verificar paquete y compatibilidad], límite de intentos de login (`@nestjs/throttler`) [PROPUESTO], validación de entrada, errores sin detalles internos, auditoría.
- Roles [APROBADO Cobranza/Admin/Gerencia; Auditor PROPUESTO]: Administrador (todo, incluida la generación manual de cobros); Cobranza (consultar clientes y cobros, registrar pagos, enviar recordatorios; no elimina ni cambia planes); Gerencia (solo lectura de cobros/indicadores con datos personales enmascarados); Auditor (solo lectura de auditoría).
- Primer administrador: se crea con un script/semilla que lee correo y contraseña **de variables de entorno**, jamás con valores en el código.
- **Regla**: ningún endpoint de negocio se despliega a Internet antes de completar el slice 5 (autenticación).
- Endurecimiento de artefactos (BLA/anti-REA): [NO APLICA] (no se distribuyen binarios).
- Inyección de prompts: [NO APLICA] (ningún contenido externo llega a un LLM).

## 7. Pruebas y fiabilidad
- Unitarias (servicios y reglas: fechas de vencimiento, saldos, estados) y e2e con Supertest. Pruebas de BD contra el Postgres de Compose; limpiar datos entre pruebas sin tocar mis datos de desarrollo (usar un esquema/base de pruebas aparte) [PROPUESTO].
- Criterios generales: `npm test`, `npm run test:e2e`, `npm run lint`, `npm run build` en verde; no se declara "funciona" sin haberlo ejecutado.
- Concurrencia: pagos con transacción y bloqueo de fila o nivel de aislamiento adecuado, con prueba.
- Respaldos: [PENDIENTE hasta el slice 7] — un respaldo nunca restaurado no cuenta.

## 8. Mantenimiento
`AGENTS.md` es la memoria del proyecto (actualizarla tras cada slice); `README.md` con cómo ejecutar y probar; `BUILD-LOG.md` como evidencia. Auditar con una conversación aparte tras los slices 3, 5 y antes de producción.
Dependencias [PROPUESTAS, aprobadas al decir APROBADO, verificando que existan con `npm view` y sean compatibles con Nest 12]: `prisma`, `@prisma/client` (+ *driver adapter* para PostgreSQL si la versión de Prisma lo exige), `@nestjs/config`, `@nestjs/schedule`, validación según la skill `nestjs-feature` (Zod/Standard Schema o class-validator), paquetes de autenticación y hash según la documentación de Nest 12, `@nestjs/throttler`, y para correo `@nestjs/mail` o `nodemailer` según la documentación. Cualquier otra: preguntar.

## 9. Riesgos abiertos
1. Brecha de respaldos Railway vs. RPO/RTO del informe.
2. Prisma 7/8 + Nest 12 ESM: configuración nueva (`prisma.config.ts`, adaptadores); riesgo de incompatibilidades. Mitigación: verificar en la documentación oficial antes de implementar.
3. Generación duplicada si el servicio corre con más de una réplica. Mitigación: restricción única + una sola réplica en Railway (o bloqueo distribuido, p. ej. `@nestjs/locks`, tras verificarlo).
4. Cobros y datos personales sin autenticación entre el slice 2 y el 5. Mitigación: no desplegar antes del slice 5.
5. Sin facturación electrónica SUNAT: el sistema no emite comprobantes legales.
6. Costos de Railway y del correo.

## 10. Supuestos
[SUPUESTO] Una sola instancia de la API. [SUPUESTO] Moneda PEN. [SUPUESTO] Un contrato = un cobro por periodo. [SUPUESTO] El proyecto está en `~/Proyectos/cobranza-isp` y el slice 0 funciona con `API_PORT` libre (el usuario aún no confirmó el `curl /health`).

## 11. Preguntas abiertas
- NO BLOQUEANTE: ¿CI en GitHub Actions? · ¿Roles exactos de Gerencia y Auditor? · Política de recargos por mora (fuera del MVP).
- BLOQUEANTE para el envío **real** de correos (slice 6): proveedor y credenciales. Mientras tanto se implementa con un *notificador* intercambiable y una implementación simulada que solo registra en consola (sin datos personales). Bloquea solo el envío real.
- BLOQUEANTE para el slice 7: cuenta de Railway, inicio de sesión del usuario, aprobación de gasto.
- Pregunta de implementación para BUILD en el slice 1: versión vigente de Prisma [NO VERIFICADO].

## 12. Registro de decisiones
| Decisión | Estado | Motivo | Alternativa |
|---|---|---|---|
| NestJS + TypeScript | APROBADO | Elegido por el usuario | — |
| Prisma como ORM | APROBADO | Elegido por el usuario; migraciones y tipos | TypeORM |
| Docker + Compose para desarrollo | APROBADO | Elegido por el usuario | — |
| Railway como despliegue | APROBADO | Más simple que AWS | AWS (informe) |
| Todo en español | APROBADO | Elegido por el usuario | — |
| Monolito modular + tareas dentro del proceso | APROBADO | Simplicidad (YAGNI) | Worker separado |
| Sin NestJS Observe | APROBADO | Telemetría de terceros no pedida | — |
| Secuencia de slices 1→7 | APROBADO | Acordada con el usuario | — |
| Contratos en el slice 2 | PROPUESTO | El slice 3 lo necesita | Posponer |
| Rol Auditor | PROPUESTO | Aparece en el informe | Omitirlo |
| Pagos que exceden el saldo → 422 | PROPUESTO | Evitar saldos negativos | Saldo a favor |
| Hash argon2/bcrypt, throttler | PROPUESTO | Seguridad estándar | — |
| BD de pruebas aparte | PROPUESTO | No tocar datos de desarrollo | — |

El plan está listo para tu revisión; BUILD debe obtener tu aprobación explícita en su propia sesión antes de implementar.
