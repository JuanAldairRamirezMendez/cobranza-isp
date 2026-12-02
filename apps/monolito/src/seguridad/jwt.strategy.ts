/* Copyright NetAndes Telecom 2026 — Estrategia JWT (passport) */

import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '../config/config.service.js';
import type { RolUsuario } from '../generated/prisma/client.js';

/** Roles aceptados en el token. El auth-service es quien los emite (M2). */
const ROLES_VALIDOS: readonly RolUsuario[] = ['ADMIN', 'COBRANZA', 'GERENCIA', 'AUDITOR'];

/**
 * Validación stateless: el monolito ya no es dueño de los usuarios (viven en
 * auth-service), así que confía en la firma del token y en sus claims.
 * Contrapartida: desactivar un usuario surte efecto cuando expira su token (1 h).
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

  validate(payload: { sub?: number; rol?: RolUsuario; correo?: string }): {
    id: number;
    rol: RolUsuario;
    correo: string;
  } | null {
    if (!payload?.sub || !payload.rol || !ROLES_VALIDOS.includes(payload.rol)) {
      return null;
    }
    return { id: payload.sub, rol: payload.rol, correo: payload.correo ?? '' };
  }
}
