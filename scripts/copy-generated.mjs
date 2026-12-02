#!/usr/bin/env node
/**
 * Copia el cliente Prisma generado (src/generated) al directorio de salida (dist/generated)
 * tras `nest build`. tsc no transpila los .js del generado de Prisma (son un paquete
 * autocontenido), así que deben copiarse para que los imports relativos del dist
 * («../generated/prisma/client.js») resuelvan en producción.
 *
 * Uso: node scripts/copy-generated.mjs <ruta-del-servicio>
 */
import { cpSync, existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const appDir = resolve(process.argv[2] ?? process.cwd());
const src = resolve(appDir, 'src/generated');
const dest = resolve(appDir, 'dist/generated');

if (!existsSync(src)) {
  console.error(`[copy-generated] No existe ${src}. Ejecuta "prisma generate" antes.`);
  process.exit(1);
}

rmSync(dest, { recursive: true, force: true });
cpSync(src, dest, { recursive: true });
console.log(`[copy-generated] ${src} -> ${dest}`);
