/* Copyright NetAndes Telecom 2026 — Autenticación y usuarios */

import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '../config/config.service.js';
import { verificarContrasena } from './password.util.js';
import { esRolValido } from './roles.util.js';
import type { RolUsuario } from '../generated/prisma/client.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Valida credenciales y devuelve un token de acceso. No revela si el correo existe. */
  async iniciarSesion(correo: string, contrasena: string): Promise<{ acceso: string }> {
    if (typeof correo !== 'string' || typeof contrasena !== 'string') {
      throw new BadRequestException('Correo y contraseña son obligatorios');
    }
    const usuario = await this.prisma.usuario.findUnique({ where: { correo } });
    const valida = verificarContrasena(contrasena, usuario?.hashContrasena);
    if (!usuario || !usuario.activo || !valida) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    return { acceso: this.generarToken(usuario.id, usuario.rol, usuario.correo) };
  }

  generarToken(id: number, rol: RolUsuario, correo: string): string {
    const opciones: JwtSignOptions = {
      secret: this.config.obtener('JWT_SECRET'),
      expiresIn: this.config.obtener('JWT_EXPIRES_IN') as unknown as JwtSignOptions['expiresIn'],
    };
    return this.jwtService.sign({ sub: id, rol, correo }, opciones);
  }

  /** Cambia el rol de un usuario. Los tokens ya emitidos conservan el rol anterior hasta expirar. */
  async cambiarRol(id: number, rol: unknown): Promise<{ actualizado: true; id: number; nuevoRol: RolUsuario }> {
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('El id del usuario no es válido');
    }
    if (!esRolValido(rol)) {
      throw new BadRequestException(`Rol inválido. Valores permitidos: ADMIN, COBRANZA, GERENCIA, AUDITOR`);
    }
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario no encontrado con id ${id}`);
    }
    await this.prisma.usuario.update({ where: { id }, data: { rol } });
    return { actualizado: true, id, nuevoRol: rol };
  }
}
