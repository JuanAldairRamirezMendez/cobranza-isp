/* Copyright NetAndes Telecom 2026 — Utilidad TOTP (RFC 6238) sin dependencias externas */

import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generarSecretoBase32(bytes = 20): string {
  const buf = randomBytes(bytes);
  let bits = 0;
  let valor = 0;
  let salida = '';
  for (const byte of buf) {
    valor = (valor << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      salida += ALFABETO_BASE32[(valor >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    salida += ALFABETO_BASE32[(valor << (5 - bits)) & 31];
  }
  return salida;
}

function decodificarBase32(secreto: string): Buffer {
  const limpio = secreto.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let valor = 0;
  const bytes: number[] = [];
  for (const ch of limpio) {
    const idx = ALFABETO_BASE32.indexOf(ch);
    if (idx === -1) continue;
    valor = (valor << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((valor >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function calcularTotp(secreto: string, pasoTiempo: number): string {
  const clave = decodificarBase32(secreto);
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(pasoTiempo));
  const hmac = createHmac('sha1', clave).update(contador).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binario =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binario % 1_000_000).padStart(6, '0');
}

export function verificarTotp(
  secreto: string,
  codigo: string,
  ventana = 1,
  ahoraMs = Date.now(),
): boolean {
  if (typeof codigo !== 'string' || !/^\d{6}$/.test(codigo.trim())) {
    return false;
  }
  const limpio = codigo.trim();
  const pasoActual = Math.floor(ahoraMs / 1000 / 30);
  const bufEntrada = Buffer.from(limpio, 'utf8');
  for (let delta = -ventana; delta <= ventana; delta++) {
    const esperado = calcularTotp(secreto, pasoActual + delta);
    const bufEsperado = Buffer.from(esperado, 'utf8');
    if (timingSafeEqual(bufEntrada, bufEsperado)) {
      return true;
    }
  }
  return false;
}

export function generarOtpAuthUrl(
  secreto: string,
  correo: string,
  emisor = 'NetAndes Telecom',
): string {
  const etiqueta = `${encodeURIComponent(emisor)}:${encodeURIComponent(correo)}`;
  return `otpauth://totp/${etiqueta}?secret=${secreto}&issuer=${encodeURIComponent(emisor)}&digits=6&period=30`;
}
