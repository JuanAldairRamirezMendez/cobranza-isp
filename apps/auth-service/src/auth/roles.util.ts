/* Copyright NetAndes Telecom 2026 — Roles válidos del sistema */

export const ROLES_VALIDOS = ['ADMIN', 'COBRANZA', 'GERENCIA', 'AUDITOR'] as const;

export type RolValido = (typeof ROLES_VALIDOS)[number];

export function esRolValido(valor: unknown): valor is RolValido {
  return typeof valor === 'string' && (ROLES_VALIDOS as readonly string[]).includes(valor);
}
