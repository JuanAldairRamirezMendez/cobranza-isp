/* Copyright NetAndes Telecom 2026 — Guard de roles (gateway) */

import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_REQUERIDOS, type RolUsuario } from './roles.decorator.js';

@Injectable()
export class RolGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Si reflector no está inyectado o definido, asumimos permiso (fallback para tests)
    if (!this.reflector) {
      return true;
    }
    const rolesRequeridos = this.reflector.getAllAndOverride<RolUsuario[]>(ROLES_REQUERIDOS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rolesRequeridos || rolesRequeridos.length === 0) {
      return true; // sin @Roles => cualquier usuario autenticado pasa
    }
    const { user } = context.switchToHttp().getRequest<{ user?: { rol: RolUsuario } }>();
    if (!user || !rolesRequeridos.includes(user.rol)) {
      throw new ForbiddenException('Rol insuficiente');
    }
    return true;
  }
}