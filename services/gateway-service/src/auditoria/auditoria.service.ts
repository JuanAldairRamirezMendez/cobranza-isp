/* Copyright NetAndes Telecom 2026 — Servicio de Auditoría (gateway) */

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export type FiltrosAuditoria = {
  usuario?: string;
  fechaInicio?: string;
  fechaFin?: string;
};

@Injectable()
export class AuditoriaService {
  constructor(private readonly prisma: PrismaService) {}

  async registrar(datos: {
    usuario: string;
    rol?: string;
    metodo: string;
    ruta: string;
    estado: number;
    ip?: string;
    correlationId?: string;
  }): Promise<void> {
    await this.prisma.auditoria.create({
      data: {
        usuario: datos.usuario,
        rol: datos.rol,
        metodo: datos.metodo,
        ruta: datos.ruta,
        estado: datos.estado,
        ip: datos.ip,
        correlationId: datos.correlationId,
      },
    });
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    filtros?: FiltrosAuditoria,
  ): Promise<{
    pagina: number;
    totalItems: number;
    itemsPorPagina: number;
    items: {
      id: number;
      fecha: Date;
      usuario: string;
      rol: string | null;
      metodo: string;
      ruta: string;
      estado: number;
      ip: string | null;
      correlationId: string | null;
    }[];
  }> {
    const donde: Record<string, unknown> = {};
    if (filtros?.usuario) {
      donde.usuario = { contains: filtros.usuario, mode: 'insensitive' };
    }
    if (filtros?.fechaInicio || filtros?.fechaFin) {
      const fecha: Record<string, Date> = {};
      // El panel opera en hora de Lima (UTC-5, sin horario de verano): los límites
      // del día deben interpretarse en esa zona, no en UTC.
      if (filtros.fechaInicio) {
        const desde = new Date(`${filtros.fechaInicio}T00:00:00.000-05:00`);
        if (!Number.isNaN(desde.getTime())) fecha.gte = desde;
      }
      if (filtros.fechaFin) {
        const hasta = new Date(`${filtros.fechaFin}T23:59:59.999-05:00`);
        if (!Number.isNaN(hasta.getTime())) fecha.lte = hasta;
      }
      if (Object.keys(fecha).length > 0) donde.fecha = fecha;
    }

    const [total, items] = await Promise.all([
      this.prisma.auditoria.count({ where: donde }),
      this.prisma.auditoria.findMany({
        where: donde,
        orderBy: { fecha: 'desc' },
        skip: page * itemsPorPagina,
        take: itemsPorPagina,
      }),
    ]);

    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items,
    };
  }
}
