/* Copyright NetAndes Telecom 2026 — Helper de pruebas: tokens firmados */

import { JwtService } from '@nestjs/jwt';

export type RolPrueba = 'ADMIN' | 'COBRANZA' | 'GERENCIA' | 'AUDITOR';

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
