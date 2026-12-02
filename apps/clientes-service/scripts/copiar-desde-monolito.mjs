#!/usr/bin/env node
/**
 * Copia los datos de planes, clientes y contratos desde la base del monolito a
 * la base del clientes-service (M3: copiar, verificar y solo después cortar).
 *
 * Uso:
 *   ORIGEN_DATABASE_URL=postgresql://.../cobranza \
 *   DESTINO_DATABASE_URL=postgresql://.../clientes \
 *   node scripts/copiar-desde-monolito.mjs
 *
 *   # Solo comparar sin escribir:
 *   node scripts/copiar-desde-monolito.mjs --verificar
 *
 * Es idempotente (upsert por id, conserva ids y fechas). Al final compara
 * conteos y la suma de precios; si no coinciden, sale con código 1.
 */
import pg from 'pg';

const { Client } = pg;
const TABLAS = ['Plan', 'Cliente', 'Contrato'];

function urlDesdeEntorno(nombreVariable, nombreBase) {
  if (process.env[nombreVariable]) {
    return process.env[nombreVariable];
  }
  const usuario = process.env.DB_USER ?? 'app';
  const clave = process.env.DB_PASSWORD ?? '';
  const puerto = process.env.DB_HOST_PORT ?? '5433';
  return `postgresql://${usuario}:${clave}@127.0.0.1:${puerto}/${nombreBase}`;
}

async function leerTodo(cliente) {
  // Un solo cliente pg no admite consultas concurrentes: se ejecutan en serie.
  const planes = await cliente.query('SELECT * FROM "Plan" ORDER BY id');
  const clientes = await cliente.query('SELECT * FROM "Cliente" ORDER BY id');
  const contratos = await cliente.query('SELECT * FROM "Contrato" ORDER BY id');
  return { planes: planes.rows, clientes: clientes.rows, contratos: contratos.rows };
}

async function copiar(destino, datos) {
  await destino.query('BEGIN');
  try {
    for (const p of datos.planes) {
      await destino.query(
        `INSERT INTO "Plan" ("id","nombre","velocidadMbps","precioMensual","activo","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT ("id") DO UPDATE SET
           "nombre"=EXCLUDED."nombre", "velocidadMbps"=EXCLUDED."velocidadMbps",
           "precioMensual"=EXCLUDED."precioMensual", "activo"=EXCLUDED."activo",
           "creadoEn"=EXCLUDED."creadoEn", "actualizadoEn"=EXCLUDED."actualizadoEn"`,
        [p.id, p.nombre, p.velocidadMbps, p.precioMensual, p.activo, p.creadoEn, p.actualizadoEn],
      );
    }

    for (const c of datos.clientes) {
      await destino.query(
        `INSERT INTO "Cliente" ("id","tipoDocumento","documento","nombres","direccion","telefono","correo","consentimientoDatos","activo","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         ON CONFLICT ("id") DO UPDATE SET
           "tipoDocumento"=EXCLUDED."tipoDocumento", "documento"=EXCLUDED."documento",
           "nombres"=EXCLUDED."nombres", "direccion"=EXCLUDED."direccion",
           "telefono"=EXCLUDED."telefono", "correo"=EXCLUDED."correo",
           "consentimientoDatos"=EXCLUDED."consentimientoDatos", "activo"=EXCLUDED."activo",
           "creadoEn"=EXCLUDED."creadoEn", "actualizadoEn"=EXCLUDED."actualizadoEn"`,
        [
          c.id, c.tipoDocumento, c.documento, c.nombres, c.direccion, c.telefono,
          c.correo, c.consentimientoDatos, c.activo, c.creadoEn, c.actualizadoEn,
        ],
      );
    }

    for (const c of datos.contratos) {
      await destino.query(
        `INSERT INTO "Contrato" ("id","clienteId","planId","fechaAlta","diaVencimiento","estado","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT ("id") DO UPDATE SET
           "clienteId"=EXCLUDED."clienteId", "planId"=EXCLUDED."planId",
           "fechaAlta"=EXCLUDED."fechaAlta", "diaVencimiento"=EXCLUDED."diaVencimiento",
           "estado"=EXCLUDED."estado", "creadoEn"=EXCLUDED."creadoEn",
           "actualizadoEn"=EXCLUDED."actualizadoEn"`,
        [c.id, c.clienteId, c.planId, c.fechaAlta, c.diaVencimiento, c.estado, c.creadoEn, c.actualizadoEn],
      );
    }

    for (const tabla of TABLAS) {
      await destino.query(
        `SELECT setval(pg_get_serial_sequence('"${tabla}"','id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM "${tabla}"`,
      );
    }
    await destino.query('COMMIT');
  } catch (error) {
    await destino.query('ROLLBACK');
    throw error;
  }
}

async function resumen(cliente) {
  const { rows } = await cliente.query(`
    SELECT
      (SELECT count(*) FROM "Plan")::int AS planes,
      (SELECT count(*) FROM "Cliente")::int AS clientes,
      (SELECT count(*) FROM "Contrato")::int AS contratos,
      (SELECT count(*) FROM "Contrato" WHERE "estado" = 'ACTIVO')::int AS contratosActivos,
      (SELECT COALESCE(sum("precioMensual"), 0)::text FROM "Plan") AS sumaPrecios
  `);
  return rows[0];
}

async function main() {
  const soloVerificar = process.argv.includes('--verificar');
  const origenUrl = urlDesdeEntorno('ORIGEN_DATABASE_URL', process.env.DB_NAME ?? 'cobranza');
  const destinoUrl = urlDesdeEntorno('DESTINO_DATABASE_URL', process.env.DB_NAME_CLIENTES ?? 'clientes');

  const origen = new Client({ connectionString: origenUrl });
  const destino = new Client({ connectionString: destinoUrl });
  await origen.connect();
  await destino.connect();

  try {
    if (!soloVerificar) {
      const datos = await leerTodo(origen);
      await copiar(destino, datos);
      console.log(
        `Copiados: ${datos.planes.length} planes, ${datos.clientes.length} clientes, ${datos.contratos.length} contratos.`,
      );
    }

    const [a, b] = await Promise.all([resumen(origen), resumen(destino)]);
    console.log('Origen :', a);
    console.log('Destino:', b);

    if (JSON.stringify(a) !== JSON.stringify(b)) {
      console.error('ERROR: los datos no coinciden entre origen y destino.');
      process.exitCode = 1;
      return;
    }
    console.log('OK: los datos coinciden (conteos, activos y suma de precios).');
  } finally {
    await origen.end();
    await destino.end();
  }
}

main().catch((error) => {
  console.error('Error copiando datos:', error.message);
  process.exitCode = 1;
});
