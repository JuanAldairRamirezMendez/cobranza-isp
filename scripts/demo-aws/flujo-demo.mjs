// Copyright NetAndes Telecom 2026 — Flujo completo de la demo con AWS Emulator.
//
// Recorre el sistema como lo haría un usuario real a través del gateway:
// login -> plan -> cliente -> contrato -> cobro -> pago -> recordatorio.
// Al final comprueba que los comprobantes y correos llegaron a S3.

import { HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';

const urlBase = process.env.GATEWAY_URL ?? 'http://127.0.0.1:3000';
const correoAdmin = process.env.ADMIN_CORREO;
const contrasenaAdmin = process.env.ADMIN_PASSWORD;
const bucket = process.env.DEMO_S3_BUCKET ?? 'netandes-comprobantes';
const region = process.env.AWS_REGION ?? 'us-east-1';

if (!correoAdmin || !contrasenaAdmin) {
  console.error('Faltan ADMIN_CORREO y ADMIN_PASSWORD (se leen del archivo .env).');
  process.exit(1);
}

const s3 = new S3Client({ region, forcePathStyle: true });

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function api(ruta, { metodo = 'GET', cuerpo, token } = {}) {
  const respuesta = await fetch(`${urlBase}${ruta}`, {
    method: metodo,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  });

  const texto = await respuesta.text();
  let datos;
  try {
    datos = texto ? JSON.parse(texto) : {};
  } catch {
    datos = { mensaje: texto };
  }

  if (!respuesta.ok) {
    const mensaje = datos?.message ?? datos?.mensaje ?? texto;
    const error = new Error(`${metodo} ${ruta} -> ${respuesta.status}: ${JSON.stringify(mensaje)}`);
    error.status = respuesta.status;
    throw error;
  }

  return datos;
}

function periodoActual() {
  return periodoDe(new Date());
}

function periodoSiguiente() {
  const fecha = new Date();
  fecha.setMonth(fecha.getMonth() + 1);
  return periodoDe(fecha);
}

function periodoDe(fecha) {
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
}

async function iniciarSesion() {
  const { acceso } = await api('/auth/login', {
    metodo: 'POST',
    cuerpo: { correo: correoAdmin, contrasena: contrasenaAdmin },
  });
  console.log(`[Auth] Sesión iniciada como ${correoAdmin}`);
  return acceso;
}

async function obtenerPlan(token) {
  const nombre = 'Plan Demo 100 Mbps';
  try {
    const plan = await api('/planes', {
      metodo: 'POST',
      token,
      cuerpo: { nombre, velocidadMbps: 100, precioMensual: '99.90' },
    });
    console.log(`[Clientes] Plan creado: ${plan.id} (${plan.nombre})`);
    return plan;
  } catch (error) {
    // Solo se reutiliza el plan si el fallo fue por nombre duplicado.
    if (error?.status !== 400 && error?.status !== 409) throw error;
    const lista = await api('/planes?page=0&itemsPorPagina=100', { token });
    const plan = lista.items?.find((item) => item.nombre === nombre);
    if (!plan) throw new Error(`No se pudo crear ni encontrar el plan ${nombre}`);
    console.log(`[Clientes] Plan reutilizado: ${plan.id} (${plan.nombre})`);
    return plan;
  }
}

async function crearCliente(token, sufijo) {
  const documento = String(10000000 + (Date.now() % 89999999));
  const cliente = await api('/clientes', {
    metodo: 'POST',
    token,
    cuerpo: {
      tipoDocumento: 'DNI',
      documento,
      nombres: `Cliente Demo ${sufijo}`,
      direccion: 'Av. Demo 123, Lima',
      telefono: '999888777',
      correo: 'cliente.demo@netandes.pe',
      consentimientoDatos: true,
    },
  });
  console.log(`[Clientes] Cliente creado: ${cliente.id} (DNI ${documento})`);
  return cliente;
}

async function crearContrato(token, clienteId, planId) {
  const contrato = await api('/contratos', {
    metodo: 'POST',
    token,
    cuerpo: { clienteId, planId, diaVencimiento: 15 },
  });
  console.log(`[Clientes] Contrato creado: ${contrato.id}`);
  return contrato;
}

async function buscarCobro(token, periodo, contratoId) {
  const lista = await api(
    `/cobros?page=0&itemsPorPagina=100&periodo=${encodeURIComponent(periodo)}`,
    { token },
  );
  return lista.items?.find((item) => item.contratoId === contratoId);
}

async function generarCobro(token, periodo, contratoId) {
  for (let intento = 1; intento <= 30; intento++) {
    await api('/cobros/generar', { metodo: 'POST', token, cuerpo: { periodo } });
    const cobro = await buscarCobro(token, periodo, contratoId);
    if (cobro) {
      console.log(`[Cobranza] Cobro ${cobro.id} disponible para ${periodo}`);
      return cobro;
    }
    // El contrato viaja por RabbitMQ desde clientes-service; se espera la copia.
    await esperar(1000);
  }
  throw new Error(`El contrato ${contratoId} no apareció en cobranza para ${periodo}`);
}

async function esperarRecordatorio(token, cobroId) {
  for (let intento = 1; intento <= 30; intento++) {
    const recordatorios = await api(`/notificaciones?cobroId=${cobroId}`, { token });
    if (Array.isArray(recordatorios) && recordatorios.length > 0) {
      console.log(`[Notificaciones] Recordatorio programado: ${recordatorios[0].id}`);
      return recordatorios;
    }
    await esperar(1000);
  }
  throw new Error(`No se programó un recordatorio para el cobro ${cobroId}`);
}

async function esperarCancelacion(token, cobroId) {
  for (let intento = 1; intento <= 30; intento++) {
    const recordatorios = await api(`/notificaciones?cobroId=${cobroId}`, { token });
    const pendientes = (recordatorios ?? []).filter((r) => r.resultado === 'SIMULADO');
    if (Array.isArray(recordatorios) && recordatorios.length > 0 && pendientes.length === 0) {
      console.log(`[Notificaciones] Recordatorios del cobro ${cobroId} cancelados por el pago`);
      return;
    }
    await esperar(1000);
  }
  throw new Error(`Los recordatorios del cobro ${cobroId} no se cancelaron tras el pago`);
}

async function esperarObjeto(clave) {
  for (let intento = 1; intento <= 30; intento++) {
    try {
      await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: clave }));
      console.log(`[S3] Objeto disponible: s3://${bucket}/${clave}`);
      return;
    } catch {
      await esperar(1000);
    }
  }
  throw new Error(`El objeto s3://${bucket}/${clave} no apareció en el emulador`);
}

const sufijo = Date.now().toString().slice(-6);
const token = await iniciarSesion();
const plan = await obtenerPlan(token);
const cliente = await crearCliente(token, sufijo);
const contrato = await crearContrato(token, cliente.id, plan.id);

const cobroActual = await generarCobro(token, periodoActual(), contrato.id);
await esperarRecordatorio(token, cobroActual.id);

console.log(`[Cobranza] Registrando pago total del cobro ${cobroActual.id} por S/ ${cobroActual.monto}`);
const pago = await api('/pagos', {
  metodo: 'POST',
  token,
  cuerpo: {
    cobroId: cobroActual.id,
    monto: cobroActual.monto,
    metodoPago: 'TRANSFERENCIA',
    referencia: `DEMO-AWS-${sufijo}`,
  },
});
console.log(`[Pagos] Pago registrado: ${pago.pago.id}`);

await esperarCancelacion(token, cobroActual.id);

const cobroFuturo = await generarCobro(token, periodoSiguiente(), contrato.id);
const recordatorios = await esperarRecordatorio(token, cobroFuturo.id);

console.log('[Notificaciones] Enviando recordatorios pendientes por SES');
const envio = await api('/notificaciones/enviar-pendientes', { metodo: 'POST', token });
console.log(`[Notificaciones] Recordatorios enviados: ${envio.enviados}`);

await esperarObjeto(`comprobantes/pago-${pago.pago.id}.json`);
await esperarObjeto(`correos/recordatorio-${recordatorios[0].id}.json`);

console.log('\nFlujo completado. Evidencia:');
console.log(`- Comprobante: s3://${bucket}/comprobantes/pago-${pago.pago.id}.json`);
console.log(`- Correo:      s3://${bucket}/correos/recordatorio-${recordatorios[0].id}.json`);
console.log(`- Cobro pagado: ${cobroActual.id}; cobro con recordatorio: ${cobroFuturo.id}`);
