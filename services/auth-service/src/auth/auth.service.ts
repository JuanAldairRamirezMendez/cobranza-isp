/* Copyright NetAndes Telecom 2026 — Autenticación y usuarios */

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '../config/config.service.js';
import { EventosService } from '../eventos/eventos.service.js';
import { verificarContrasena, hashearContrasena } from './password.util.js';
import { esRolValido } from './roles.util.js';
import type { RolUsuario } from '../generated/prisma/client.js';

const LONGITUD_MINIMA_CONTRASENA = 8;
/** Tiempo de vida del token de recuperación de contraseña. */
const TTL_RECUPERACION_MS = 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly eventos: EventosService,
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

  /** Crea un usuario (gestión por ADMIN). Correo duplicado responde 409. */
  async crearUsuario(datos: {
    correo: string;
    contrasena: string;
    rol: unknown;
    nombre?: string;
  }): Promise<{
    id: number;
    correo: string;
    rol: RolUsuario;
    nombre: string;
    activo: boolean;
    creadoEn: Date;
  }> {
    if (typeof datos?.correo !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo)) {
      throw new BadRequestException('El correo es obligatorio y debe tener formato válido');
    }
    if (typeof datos.contrasena !== 'string' || datos.contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
      throw new BadRequestException(
        `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres`,
      );
    }
    if (!esRolValido(datos.rol)) {
      throw new BadRequestException('Rol inválido. Valores permitidos: ADMIN, COBRANZA, GERENCIA, AUDITOR');
    }
    const existe = await this.prisma.usuario.findUnique({
      where: { correo: datos.correo.toLowerCase() },
      select: { id: true },
    });
    if (existe) {
      throw new ConflictException(`Ya existe un usuario con el correo ${datos.correo}`);
    }
    const usuario = await this.prisma.usuario.create({
      data: {
        nombre: datos.nombre?.trim() || datos.correo,
        correo: datos.correo.toLowerCase(),
        hashContrasena: hashearContrasena(datos.contrasena),
        rol: datos.rol,
      },
    });
    return {
      id: usuario.id,
      correo: usuario.correo,
      rol: usuario.rol,
      nombre: usuario.nombre,
      activo: usuario.activo,
      creadoEn: usuario.creadoEn,
    };
  }

  /** Listado paginado de usuarios (ADMIN). Nunca expone el hash de la contraseña. */
  async listarUsuarios(
    page = 0,
    itemsPorPagina = 20,
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: unknown[] }> {
    const [total, items] = await Promise.all([
      this.prisma.usuario.count(),
      this.prisma.usuario.findMany({
        skip: page * itemsPorPagina,
        take: itemsPorPagina,
        orderBy: { id: 'asc' },
        select: {
          id: true,
          nombre: true,
          correo: true,
          rol: true,
          activo: true,
          creadoEn: true,
        },
      }),
    ]);
    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items,
    };
  }

  /** El ADMIN redefine la contraseña de cualquier usuario. */
  async redefinirContrasena(id: number, contrasena: string): Promise<{ actualizado: true; id: number }> {
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('El id del usuario no es válido');
    }
    if (typeof contrasena !== 'string' || contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
      throw new BadRequestException(
        `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres`,
      );
    }
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) {
      throw new NotFoundException(`Usuario no encontrado con id ${id}`);
    }
    await this.prisma.usuario.update({
      where: { id },
      data: { hashContrasena: hashearContrasena(contrasena) },
    });
    return { actualizado: true, id };
  }

  /**
   * El usuario cambia su propia contraseña. El JWT vigente conserva sus claims
   * hasta expirar (validación stateless del gateway).
   */
  async cambiarContrasena(
    usuarioId: number,
    actual: string,
    nueva: string,
  ): Promise<{ actualizado: true }> {
    if (typeof actual !== 'string' || typeof nueva !== 'string') {
      throw new BadRequestException('La contraseña actual y la nueva son obligatorias');
    }
    if (nueva.length < LONGITUD_MINIMA_CONTRASENA) {
      throw new BadRequestException(
        `La nueva contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres`,
      );
    }
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario || !verificarContrasena(actual, usuario.hashContrasena)) {
      throw new UnauthorizedException('La contraseña actual no es correcta');
    }
    await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { hashContrasena: hashearContrasena(nueva) },
    });
    return { actualizado: true };
  }

  /**
   * Solicita el enlace de recuperación. Siempre responde lo mismo (no revela si
   * el correo está registrado). Solo emite el evento al correo cuando el usuario
   * existe: notificaciones-service envía el enlace por SES (emulado en la demo).
   */
  async recuperarContrasena(correo: string, correlationId: string): Promise<{ mensaje: string }> {
    if (typeof correo !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      // Misma respuesta que cuando el correo existe: sin fuga de información.
      return { mensaje: 'Si el correo está registrado, recibirá un enlace para recuperar la contraseña.' };
    }
    const usuario = await this.prisma.usuario.findUnique({
      where: { correo: correo.toLowerCase() },
      select: { id: true, activo: true, correo: true },
    });
    if (!usuario || !usuario.activo) {
      return { mensaje: 'Si el correo está registrado, recibirá un enlace para recuperar la contraseña.' };
    }

    const token = randomBytes(32).toString('hex');
    const expiraEn = new Date(Date.now() + TTL_RECUPERACION_MS);
    const hashToken = sha256Hex(token);
    await this.prisma.recuperacionContrasena.create({
      data: {
        correo: usuario.correo,
        hashToken,
        expiraEn,
      },
    });
    const base = this.config.obtener('FRONTEND_URL').replace(/\/$/, '');
    const enlace = `${base}/recuperar?token=${encodeURIComponent(token)}`;
    await this.eventos.emitirCorreoRecuperarContrasena(
      { correo: usuario.correo, enlace, expiraEn: expiraEn.toISOString() },
      correlationId,
    );
    return { mensaje: 'Si el correo está registrado, recibirá un enlace para recuperar la contraseña.' };
  }

  /** Completa la recuperación con el token del correo. Uso único. */
  async definirContrasena(token: string, contrasena: string): Promise<{ mensaje: string }> {
    const MENSAJE = 'Contraseña redefinida. Ya puede iniciar sesión.';
    if (typeof token !== 'string' || typeof contrasena !== 'string') {
      throw new BadRequestException('El token y la nueva contraseña son obligatorios');
    }
    if (contrasena.length < LONGITUD_MINIMA_CONTRASENA) {
      throw new BadRequestException(
        `La contraseña debe tener al menos ${LONGITUD_MINIMA_CONTRASENA} caracteres`,
      );
    }
    const registro = await this.prisma.recuperacionContrasena.findUnique({
      where: { hashToken: sha256Hex(token) },
    });
    if (!registro || registro.usado || registro.expiraEn.getTime() < Date.now()) {
      throw new BadRequestException('El token de recuperación es inválido o ha caducado');
    }
    const usuario = await this.prisma.usuario.findUnique({
      where: { correo: registro.correo },
      select: { id: true },
    });
    if (!usuario) {
      throw new BadRequestException('El token de recuperación es inválido o ha caducado');
    }
    await this.prisma.$transaction([
      this.prisma.recuperacionContrasena.update({
        where: { id: registro.id },
        data: { usado: true },
      }),
      this.prisma.usuario.update({
        where: { id: usuario.id },
        data: { hashContrasena: hashearContrasena(contrasena) },
      }),
    ]);
    return { mensaje: MENSAJE };
  }
}

function sha256Hex(valor: string): string {
  return createHash('sha256').update(valor).digest('hex');
}
