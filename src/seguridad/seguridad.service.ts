/* Copyright NetAndes Telecom 2026 — Seguridad Service */

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '../config/config.service.js';
import { verificarContrasena } from './password.util.js';

export type UsuarioAutenticado = { id: number; rol: string; correo: string };

@Injectable()
export class SeguridadService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Valida credenciales y devuelve un token de acceso. No revela si el correo existe. */
  async iniciarSesion(correo: string, contrasena: string): Promise<{ acceso: string }> {
    const usuario = await this.prisma.usuario.findUnique({ where: { correo } });
    const valida = verificarContrasena(contrasena, usuario?.hashContrasena);
    if (!usuario || !usuario.activo || !valida) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    return { acceso: this.generarToken(usuario.id, usuario.rol, usuario.correo) };
  }

  generarToken(id: number, rol: string, correo: string): string {
    const opciones: JwtSignOptions = {
      secret: this.config.obtener('JWT_SECRET'),
      expiresIn: this.config.obtener('JWT_EXPIRES_IN') as unknown as JwtSignOptions['expiresIn'],
    };
    return this.jwtService.sign({ sub: id, rol, correo }, opciones);
  }
}