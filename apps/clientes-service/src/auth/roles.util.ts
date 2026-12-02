/* Copyright NetAndes Telecom 2026 — Roles y utilidades de autorización */

/** Roles emitidos por auth-service. Este servicio solo los valida (no los administra). */
export const ROLES_VALIDOS = ['ADMIN', 'COBRANZA', 'GERENCIA', 'AUDITOR'] as const;

export type RolUsuario = (typeof ROLES_VALIDOS)[number];

export function esRolValido(valor: unknown): valor is RolUsuario {
  return typeof valor === 'string' && (ROLES_VALIDOS as readonly string[]).includes(valor);
}
