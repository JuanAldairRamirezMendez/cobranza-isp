/* Copyright NetAndes Telecom 2026 — Servidor del panel de demo.
   Solo lectura: consulta Docker y AWS Emulator (con firma SigV4 via SDK).
   No modifica nada. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __dirname = join(fileURLToPath(import.meta.url), '..');

const PUERTO = Number(process.env.DEMO_PANEL_PORT ?? 8090);
const GATEWAY_URL = process.env.GATEWAY_URL ?? 'http://127.0.0.1:3000';
const WEB_URL = process.env.WEB_URL ?? 'http://127.0.0.1:8443';
const COMPOSE_PROJECT = process.env.COMPOSE_PROJECT_NAME ?? 'cobranza-isp';

// Servicios esperados en el compose
const SERVICIOS_ESPERADOS = [
  { nombre: 'gateway', puerto: 3000, salud: '/health' },
  { nombre: 'web', puerto: 8443, salud: '/' },
  { nombre: 'auth', puerto: 3002, salud: '/health' },
  { nombre: 'clientes', puerto: 3001, salud: '/health' },
  { nombre: 'cobranza', puerto: 3005, salud: '/health' },
  { nombre: 'notificaciones', puerto: 3003, salud: '/health' },
  { nombre: 'db', puerto: 5432, salud: null },
  { nombre: 'rabbitmq', puerto: 5672, salud: null },
  { nombre: 'mailpit', puerto: 8025, salud: null },
  { nombre: 'aws-emulator', puerto: 9297, salud: null },
];

// Cache simple en memoria
let cache = {
  docker: null,
  aws: null,
  gateway: null,
  timestamp: 0,
};
const CACHE_TTL_MS = 3000; // 3 segundos

async function ejecutarComando(comando, args, opciones = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(comando, args, { ...opciones, shell: false });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (d) => (stdout += d.toString()));
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('close', (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `Código ${code}`));
    });
    proc.on('error', reject);
  });
}

async function obtenerEstadoDocker() {
  try {
    const salida = await ejecutarComando('docker', [
      'ps',
      '--filter',
      `label=com.docker.compose.project=${COMPOSE_PROJECT}`,
      '--format',
      '{{json .}}',
    ]);
    const contenedores = salida
      .split('\n')
      .filter((l) => l)
      .map((l) => JSON.parse(l));

    const mapa = new Map();
    for (const c of contenedores) {
      // Las labels vienen como string JSON en c.Labels, parsearlas
      let labels = {};
      try {
        // El formato es "key1=value1,key2=value2,..."
        const labelsStr = c.Labels || '';
        for (const pair of labelsStr.split(',')) {
          const idx = pair.indexOf('=');
          if (idx > 0) {
            const key = pair.slice(0, idx);
            const value = pair.slice(idx + 1);
            labels[key] = value;
          }
        }
      } catch {
        labels = {};
      }
      const svc = labels['com.docker.compose.service'];
      if (svc) {
        const puertos = c.Ports || '';
        // Determinar salud del Status
        let salud = 'starting';
        if (c.Status.includes('healthy')) salud = 'healthy';
        else if (c.Status.includes('unhealthy')) salud = 'unhealthy';
        else if (c.State === 'running') salud = 'healthy'; // sin healthcheck pero running

        mapa.set(svc, {
          nombre: svc,
          contenedor: c.Names,
          estado: c.Status,
          salud,
          puertos: puertos,
          imagen: c.Image,
        });
      }
    }

    return SERVICIOS_ESPERADOS.map((s) => ({
      ...s,
      ...mapa.get(s.nombre),
      encontrado: mapa.has(s.nombre),
    })).sort((a, b) => a.nombre.localeCompare(b.nombre));
  } catch (e) {
    return SERVICIOS_ESPERADOS.map((s) => ({ ...s, encontrado: false, error: e.message }));
  }
}

async function obtenerHealthGateway() {
  try {
    const res = await fetch(`${GATEWAY_URL}/health`, { signal: AbortSignal.timeout(3000) });
    if (res.ok) {
      const data = await res.json();
      return { ok: true, ...data };
    }
    return { ok: false, status: res.status };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function obtenerEstadoAWS() {
  // Si no hay credenciales del emulador, devolver error temprano
  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_ENDPOINT_URL) {
    return { error: 'Credenciales del emulador no configuradas', buckets: [], identidades: [], secreto: null };
  }

  // Importar SDKs dinámicamente para que fallen graciosamente si no están
  let S3Client, ListBucketsCommand, ListObjectsV2Command;
  let SESv2Client, ListEmailIdentitiesCommand;
  let SecretsManagerClient, GetSecretValueCommand;

  try {
    ({ S3Client, ListBucketsCommand, ListObjectsV2Command } = await import('@aws-sdk/client-s3'));
    ({ SESv2Client, ListEmailIdentitiesCommand } = await import('@aws-sdk/client-sesv2'));
    ({ SecretsManagerClient, GetSecretValueCommand } = await import('@aws-sdk/client-secrets-manager'));
  } catch (e) {
    return { error: `SDK AWS no disponible: ${e.message}`, buckets: [], identidades: [], secreto: null };
  }

  const configBase = {
    region: process.env.AWS_REGION ?? 'us-east-1',
    endpoint: process.env.AWS_ENDPOINT_URL,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    // Desactivar verificación de TLS para el emulador local (certificado self-signed).
    // Los scripts levantar.sh ya configuran NODE_EXTRA_CA_CERS y AWS_CA_BUNDLE,
    // pero setea tls: false para asegurar que el SDK no falle con certificados autofirmados.
    tls: false,
    // forcePathStyle solo para S3
  };

  const resultado = { buckets: [], objetos: [], identidades: [], secreto: null, error: null };

  try {
    const s3 = new S3Client({ ...configBase, forcePathStyle: true });
    const buckets = await s3.send(new ListBucketsCommand({}));
    resultado.buckets = (buckets.Buckets ?? []).map((b) => b.Name);

    for (const bucket of resultado.buckets) {
      try {
        const objs = await s3.send(new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 50 }));
        for (const o of objs.Contents ?? []) {
          resultado.objetos.push({
            bucket,
            key: o.Key,
            size: o.Size,
            lastModified: o.LastModified,
          });
        }
      } catch {
        // bucket sin permisos o vacío
      }
    }
    // Ordenar objetos por fecha descendente (más reciente primero)
    resultado.objetos.sort((a, b) => new Date(b.lastModified) - new Date(a.lastModified));
  } catch (e) {
    resultado.error = `S3: ${e.message}`;
  }

  try {
    const ses = new SESv2Client(configBase);
    const ids = await ses.send(new ListEmailIdentitiesCommand({}));
    resultado.identidades = (ids.EmailIdentities ?? []).map((i) => ({
      identidad: i.IdentityName,
      verificada: i.VerificationStatus === 'SUCCESS',
      estado: i.VerificationStatus,
    }));
  } catch (e) {
    if (!resultado.error) resultado.error = `SES: ${e.message}`;
  }

  try {
    const sm = new SecretsManagerClient(configBase);
    const secreto = await sm.send(new GetSecretValueCommand({ SecretId: 'cobranza/demo/aws' }));
    resultado.secreto = JSON.parse(secreto.SecretString ?? '{}');
  } catch (e) {
    if (!resultado.error) resultado.error = `Secrets Manager: ${e.message}`;
  }

  return resultado;
}

async function leerObjetoS3(bucket, key) {
  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_ENDPOINT_URL) {
    throw new Error('Credenciales del emulador no configuradas');
  }
  const { S3Client, GetObjectCommand } = await import('@aws-sdk/client-s3');
  const s3 = new S3Client({
    region: process.env.AWS_REGION ?? 'us-east-1',
    endpoint: process.env.AWS_ENDPOINT_URL,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    tls: false,
    forcePathStyle: true,
  });
  const resp = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  const texto = await resp.Body.transformToString();
  try {
    return { bucket, key, contenido: JSON.parse(texto), esJson: true };
  } catch {
    return { bucket, key, contenido: texto, esJson: false };
  }
}

async function obtenerHealthWeb() {
  try {
    const res = await fetch(`${WEB_URL}/`, { signal: AbortSignal.timeout(3000) });
    return { ok: res.ok, status: res.status, url: WEB_URL };
  } catch (e) {
    return { ok: false, error: e.message, url: WEB_URL };
  }
}

async function obtenerTodo(force = false) {
  const ahora = Date.now();
  if (!force && cache.timestamp && ahora - cache.timestamp < CACHE_TTL_MS) {
    return cache;
  }

  const [docker, gateway, web, aws] = await Promise.all([
    obtenerEstadoDocker(),
    obtenerHealthGateway(),
    obtenerHealthWeb(),
    obtenerEstadoAWS(),
  ]);

  cache = { docker, gateway, web, aws, timestamp: ahora };
  return cache;
}

function respuestaJson(res, data, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify(data));
}

function respuestaHtml(res, html) {
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(html);
}

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PUERTO}`);

  if (url.pathname === '/api/estado') {
    const data = await obtenerTodo();
    return respuestaJson(res, data);
  }

  if (url.pathname === '/api/estado/refresh') {
    const data = await obtenerTodo(true);
    return respuestaJson(res, data);
  }

  if (url.pathname === '/api/s3/objeto') {
    const bucket = url.searchParams.get('bucket') ?? '';
    const key = url.searchParams.get('key') ?? '';
    if (!bucket || !key) {
      return respuestaJson(res, { error: 'bucket y key son obligatorios' }, 400);
    }
    try {
      const objeto = await leerObjetoS3(bucket, key);
      return respuestaJson(res, objeto);
    } catch (e) {
      return respuestaJson(res, { error: e.message }, 404);
    }
  }

  // Servir index.html para todo lo demás (SPA simple)
  try {
    const html = await readFile(join(__dirname, 'index.html'), 'utf-8');
    respuestaHtml(res, html);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('index.html no encontrado');
  }
});

servidor.listen(PUERTO, '127.0.0.1', () => {
  console.log(`Panel de demo escuchando en http://127.0.0.1:${PUERTO}`);
});

process.on('SIGINT', () => {
  console.log('\nCerrando panel...');
  servidor.close(() => process.exit(0));
});