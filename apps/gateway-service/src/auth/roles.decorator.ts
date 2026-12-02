/* Copyright NetAndes Telecom 2026 — Decorador @Roles (gateway) */

import { SetMetadata } from '@nestjs/common';

export type RolUsuario = 'ADMIN' | 'COBRANZA' | 'GERENCIA' | 'AUDITOR';

export const ROLES_REQUERIDOS = 'rolesRequeridos';

/** Restringe una ruta a los roles indicados. Sin este decorador, cualquier usuario autenticado pasa. */
export const Roles = (...roles: RolUsuario[]) => SetMetadata(ROLES_REQUERIDOS, roles);