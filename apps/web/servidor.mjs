// Copyright NetAndes Telecom 2026 — Servidor estático SPA para el frontend.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = join(fileURLToPath(import.meta.url), '..');
const DIST_DIR = resolve(__dirname, 'dist');
const PUERTO = Number(process.env.PORT ?? 8443);
const API_PROXY_TARGET = (process.env.API_PROXY_TARGET ?? 'http://gateway:3000').replace(/\/$/, '');

function construirCsp() {
  const apiUrl = process.env.VITE_API_URL;
  let apiOrigin = '';
  if (apiUrl && /^https?:\/\//i.test(apiUrl)) {
    try {
      apiOrigin = ` ${new URL(apiUrl).origin}`;
    } catch {
      apiOrigin = '';
    }
  }
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data:",
    "font-src 'self' data: https://fonts.gstatic.com",
    `connect-src 'self'${apiOrigin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const CSP = construirCsp();

function aplicarCabecerasSeguridad(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', CSP);
  const proto = req.headers['x-forwarded-proto'];
  if (proto === 'https' || process.env.ENABLE_HSTS === 'true') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

async function leerArchivoSeguro(rutaRelativa) {
  const limpia = normalize(rutaRelativa).replace(/^(\.\.[/\\])+/, '');
  const rutaCompleta = resolve(DIST_DIR, limpia.replace(/^[/\\]+/, ''));
  if (!rutaCompleta.startsWith(DIST_DIR)) return null;
  try {
    const info = await stat(rutaCompleta);
    if (info.isFile()) {
      return { ruta: rutaCompleta, contenido: await readFile(rutaCompleta) };
    }
  } catch {
    return null;
  }
  return null;
}

async function proxyApi(req, res, url) {
  const destino = `${API_PROXY_TARGET}${url.pathname.replace(/^\/api/, '') || '/'}${url.search}`;
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
  const headers = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (!v || k === 'host' || k === 'connection' || k === 'content-length') continue;
    headers[k] = Array.isArray(v) ? v.join(', ') : v;
  }

  try {
    const upstream = await fetch(destino, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    });
    const outHeaders = {};
    upstream.headers.forEach((value, key) => {
      if (
        key === 'transfer-encoding' ||
        key === 'content-encoding' ||
        key === 'content-length' ||
        key === 'set-cookie'
      ) {
        return;
      }
      outHeaders[key] = value;
    });
    const setCookies = typeof upstream.headers.getSetCookie === 'function' ? upstream.headers.getSetCookie() : [];
    const buf = Buffer.from(await upstream.arrayBuffer());
    if (setCookies.length > 0) {
      res.setHeader('set-cookie', setCookies);
    }
    res.writeHead(upstream.status, outHeaders);
    res.end(buf);
  } catch {
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ statusCode: 502, message: 'No se pudo conectar con el gateway.' }));
  }
}

const servidor = createServer(async (req, res) => {
  aplicarCabecerasSeguridad(req, res);
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PUERTO}`);

  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    await proxyApi(req, res, url);
    return;
  }
  const archivo = await leerArchivoSeguro(url.pathname === '/' ? 'index.html' : url.pathname);

  if (archivo) {
    const ext = extname(archivo.ruta);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
    res.end(archivo.contenido);
    return;
  }

  // Fallback SPA para rutas del cliente (ej. /recuperar?token=...)
  const index = await leerArchivoSeguro('index.html');
  if (index) {
    res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
    res.end(index.contenido);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('No encontrado');
});

servidor.listen(PUERTO, '0.0.0.0', () => {
  console.log(`Frontend escuchando en http://0.0.0.0:${PUERTO}`);
});
