/* Copyright NetAndes Telecom 2026 — Estrategia JWT (auth-service) */

import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '../config/config.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RolUsuario } from '../generated/prisma/client.js';

export type UsuarioAutenticado = { id: number; rol: RolUsuario; correo: string };

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.obtener('JWT_SECRET'),
    });
  }

  /**
   * El auth-service es dueño de los usuarios, así que valida el token contra su
   * propia base: un usuario desactivado pierde acceso de inmediato.
   */
  async validate(payload: { sub?: number }): Promise<UsuarioAutenticado | null> {
    if (!payload?.sub) {
      return null;
    }
    const usuario = await this.prisma.usuario.findUnique({ where: { id: payload.sub } });
    if (!usuario || !usuario.activo) {
      return null;
    }
    return { id: usuario.id, rol: usuario.rol, correo: usuario.correo };
  }
}
