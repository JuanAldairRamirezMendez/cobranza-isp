/* Copyright NetAndes Telecom 2026 — Decorador @Roles */

import { SetMetadata } from '@nestjs/common';
import type { RolUsuario } from '../generated/prisma/client.js';

export const ROLES_REQUERIDOS = 'rolesRequeridos';

/** Restringe una ruta a los roles indicados. Sin este decorador, cualquier usuario autenticado pasa. */
export const Roles = (...roles: RolUsuario[]) => SetMetadata(ROLES_REQUERIDOS, roles);
