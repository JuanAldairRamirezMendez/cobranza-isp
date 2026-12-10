/* Copyright NetAndes Telecom 2026 — Guard global JWT (gateway) */

import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ES_PUBLICO } from './public.decorator.js';

/**
 * Guard global que protege todas las rutas excepto las marcadas con @Public().
 * Usa la estrategia JWT stateless del gateway.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') implements CanActivate {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const reflector = this.reflector;
    if (!reflector) {
      return true;
    }
    const esPublico = reflector.getAllAndOverride<boolean>(ES_PUBLICO, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (esPublico) {
      return true;
    }
    return (await super.canActivate(context)) as boolean;
  }
}