/* Copyright NetAndes Telecom 2026 — Estrategia JWT (gateway) */

import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '../config/config.service.js';
import type { RolUsuario } from './roles.decorator.js';

export type UsuarioAutenticado = { id: number; rol: RolUsuario; correo: string };

/**
 * El gateway valida el JWT de forma **stateless** (confía en la firma y claims;
 * desactivar un usuario tarda hasta el TTL de 1 h, igual que en el monolito).
 * El auth-service es la única fuente de verdad de usuarios; el gateway no
 * consulta su base de datos.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'clave_de_pruebas_jwt_minimo_32_caracteres_000',
    });
  }

  /**
   * Validación stateless: extrae el payload del token verificado.
   * No consulta base de datos; el auth-service controla activación/desactivación.
   */
  async validate(payload: { sub?: number; rol?: RolUsuario; correo?: string }): Promise<UsuarioAutenticado | null> {
    if (!payload?.sub || !payload?.rol || !payload?.correo) {
      return null;
    }
    return { id: payload.sub, rol: payload.rol, correo: payload.correo };
  }
}