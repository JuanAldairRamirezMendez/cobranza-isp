/* Copyright NetAndes Telecom 2026 — Estrategia JWT (stateless) */

import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '../config/config.service.js';
import { esRolValido, type RolUsuario } from './roles.util.js';

export type UsuarioAutenticado = { id: number; rol: RolUsuario; correo: string };

/**
 * Los usuarios viven en auth-service, así que este servicio confía en la firma
 * del token y en sus claims. Contrapartida: desactivar un usuario surte efecto
 * cuando expira su token (TTL de 1 h configurable).
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.obtener('JWT_SECRET'),
    });
  }

  validate(payload: { sub?: number; rol?: unknown; correo?: string }): UsuarioAutenticado | null {
    if (!payload?.sub || !esRolValido(payload.rol)) {
      return null;
    }
    return { id: payload.sub, rol: payload.rol, correo: payload.correo ?? '' };
  }
}
