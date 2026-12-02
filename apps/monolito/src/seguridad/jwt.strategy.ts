/* Copyright NetAndes Telecom 2026 — Estrategia JWT (passport) */

import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { ConfigService } from '../config/config.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RolUsuario } from '../generated/prisma/client.js';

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

  async validate(payload: { sub: number }): Promise<{ id: number; rol: RolUsuario; correo: string } | null> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: payload.sub } });
    if (!usuario || !usuario.activo) {
      return null;
    }
    return { id: usuario.id, rol: usuario.rol, correo: usuario.correo };
  }
}