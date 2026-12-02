/* Copyright NetAndes Telecom 2026 — Roles Service (auth-service) */

import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { esRolValido } from '../auth/roles.util.js';
import type { RolUsuario } from '../generated/prisma/client.js';

/** Solo datos públicos del usuario: nunca el hash de la contraseña. */
const SELECT_USUARIO_PUBLICO = {
  id: true,
  nombre: true,
  correo: true,
  rol: true,
  activo: true,
} as const;

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async findByName(nombre: RolUsuario) {
    return this.prisma.usuario.findFirst({
      where: { rol: nombre },
      select: SELECT_USUARIO_PUBLICO,
    });
  }

  /** Roles distintos que tienen usuarios asignados. */
  async findAll(): Promise<string[]> {
    const usuarios = await this.prisma.usuario.findMany({ select: { rol: true } });
    return [...new Set(usuarios.map((u) => u.rol))];
  }

  async crear(nombre: unknown) {
    if (!esRolValido(nombre)) {
      throw new BadRequestException('Rol inválido. Valores permitidos: ADMIN, COBRANZA, GERENCIA, AUDITOR');
    }
    return this.findByName(nombre);
  }
}
