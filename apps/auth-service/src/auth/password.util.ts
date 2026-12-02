/* Copyright NetAndes Telecom 2026 — Utilidad de hash de contraseñas (scrypt) */

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const LONGITUD_SAL = 16;
const LONGITUD_HASH = 64;

/** Genera un hash con sal a partir de la contraseña en texto plano. Formato: "sal:hash" en hex. */
export function hashearContrasena(textoPlano: string): string {
  const sal = randomBytes(LONGITUD_SAL).toString('hex');
  const hash = scryptSync(textoPlano, sal, LONGITUD_HASH).toString('hex');
  return `${sal}:${hash}`;
}

/**
 * Verifica una contraseña contra el hash almacenado.
 * Si no hay hash (usuario inexistente) calcula un hash falso para igualar el tiempo de respuesta
 * y no revelar qué correos están registrados.
 */
export function verificarContrasena(textoPlano: string, almacenado?: string): boolean {
  const [sal, hash] = (almacenado ?? '').split(':');
  if (!sal || !hash) {
    scryptSync(textoPlano, '00'.repeat(LONGITUD_SAL), LONGITUD_HASH);
    return false;
  }
  const actual = scryptSync(textoPlano, sal, LONGITUD_HASH);
  const esperado = Buffer.from(hash, 'hex');
  return actual.length === esperado.length && timingSafeEqual(actual, esperado);
}
