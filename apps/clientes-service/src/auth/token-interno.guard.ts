/* Copyright NetAndes Telecom 2026 — Guard de token interno entre servicios */

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { ConfigService } from '../config/config.service.js';

/**
 * Protege las rutas /interno, que solo deben ser llamadas por otros servicios
 * (nunca por el gateway ni por clientes externos). Usa comparación de tiempo
 * constante para no filtrar el token por temporización.
 */
@Injectable()
export class TokenInternoGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const esperado = this.config.obtener('INTERNO_TOKEN');
    if (!esperado) {
      throw new UnauthorizedException('Las rutas internas están deshabilitadas');
    }

    const request = context.switchToHttp().getRequest();
    const recibido = request.headers['x-interno-token'];
    if (typeof recibido !== 'string' || recibido.length !== esperado.length) {
      throw new UnauthorizedException('Token interno inválido');
    }
    if (!timingSafeEqual(Buffer.from(recibido), Buffer.from(esperado))) {
      throw new UnauthorizedException('Token interno inválido');
    }
    return true;
  }
}
