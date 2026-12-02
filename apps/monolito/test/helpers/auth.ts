/* Copyright NetAndes Telecom 2026 — Helper de pruebas: tokens firmados */

import { JwtService } from '@nestjs/jwt';

export type RolPrueba = 'ADMIN' | 'COBRANZA' | 'GERENCIA' | 'AUDITOR';

/**
 * Firma un token válido para las pruebas e2e del monolito.
 *
 * Desde M2 el login vive en auth-service. Los dominios que no son auth (cobros,
 * pagos, recordatorios) no deben depender de ese servicio para probarse: firman
 * un token con el mismo secreto y claims que emitiría auth-service.
 */
export function crearTokenPrueba(
  rol: RolPrueba,
  opciones: { id?: number; correo?: string } = {},
): string {
  const jwt = new JwtService({ secret: process.env.JWT_SECRET });
  return jwt.sign(
    { sub: opciones.id ?? 1, rol, correo: opciones.correo ?? `${rol.toLowerCase()}@test.pe` },
    { expiresIn: '1h' },
  );
}
