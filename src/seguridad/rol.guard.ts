/* Copyright NetAndes Telecom 2026 — Rol Guard */

import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class RolGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const user = request['user'];

    if (!user || !user.rol) {
      throw new ForbiddenException('Rol de usuario no encontrado');
    }

    // Verificar que el usuario tenga rol COBRANZA o superior (ADMIN tiene acceso a todo)
    const rolesPermitidos = ['ADMIN', 'COBRANZA', 'GERENCIA', 'AUDITOR'];
    const tieneAcceso = rolesPermitidos.includes(user.rol);

    if (!tieneAcceso) {
      throw new ForbiddenException('No tiene permisos para esta operación');
    }

    return true;
  }
}