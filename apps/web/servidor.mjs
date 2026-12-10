// Copyright NetAndes Telecom 2026 — Servidor estático SPA para el frontend.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = join(fileURLToPath(import.meta.url), '..');
const DIST_DIR = resolve(__dirname, 'dist');
const PUERTO = Number(process.env.PORT ?? 8443);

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

const servidor = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PUERTO}`);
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
