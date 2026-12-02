/* Copyright NetAndes Telecom 2026 — Guard de autorización por rol */

import { Injectable, type CanActivate, type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_REQUERIDOS } from '../auth/roles.decorator.js';
import type { RolUsuario } from '../generated/prisma/client.js';

@Injectable()
export class RolGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const rolesRequeridos = this.reflector.getAllAndOverride<RolUsuario[]>(ROLES_REQUERIDOS, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Sin roles declarados, la ruta solo exige estar autenticado (lo resuelve JwtAuthGuard).
    if (!rolesRequeridos || rolesRequeridos.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const usuario = request['user'] as { rol?: RolUsuario } | undefined;

    if (!usuario || !usuario.rol || !rolesRequeridos.includes(usuario.rol)) {
      throw new ForbiddenException('No tiene permisos para esta operación');
    }

    return true;
  }
}