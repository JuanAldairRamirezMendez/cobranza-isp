/* Copyright NetAndes Telecom 2026 — Seguridad Service */

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '../config/config.service.js';

@Injectable()
export class SeguridadService {
  constructor(
    private readonly jwtService: JwtService,
    public readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async validarToken(token: string) {
    try {
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.config.obtener('JWT_SECRET'),
      });
      return payload;
    } catch (error) {
      throw new UnauthorizedException('Token inválido o expirado');
    }
  }

  async obtenerUsuario(id: number) {
    return this.prisma.usuario.findUnique({
      where: { id },
    });
  }

  async generarToken(id: number, rol: string, correo: string) {
    return this.jwtService.sign(
      { sub: id, rol, correo },
      { secret: this.config.obtener('JWT_SECRET'), expiresIn: '1h' },
    );
  }
}