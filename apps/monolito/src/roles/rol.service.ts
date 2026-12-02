/* Copyright NetAndes Telecom 2026 — Rol Service */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RolUsuario } from '../generated/prisma/client.js';

@Injectable()
export class RolService {
  constructor(private readonly prisma: PrismaService) {}

  async findByName(nombre: RolUsuario) {
    return this.prisma.usuario.findFirst({
      where: { rol: nombre },
    });
  }

  async findAll() {
    // Return distinct roles from usuarios
    const usuarios = await this.prisma.usuario.findMany({
      select: { rol: true },
    });

    // Get unique roles
    const rolesUnicos = [...new Set(usuarios.map((u: { rol: string }) => u.rol))];
    return rolesUnicos;
  }
}