/* Copyright NetAndes Telecom 2026 — Planes Service */

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export type PlanConContratos = {
  id: number;
  nombre: string;
  velocidadMbps: number;
  precioMensual: string;
  activo: boolean;
  creadoEn: Date;
  actualizadoEn: Date;
};

export type PlanCreateInput = {
  nombre: string;
  velocidadMbps: number;
  precioMensual: string | number;
};

export type PlanUpdateInput = Partial<Omit<PlanConContratos, 'id'>>;

@Injectable()
export class PlanesService {
  constructor(private readonly prisma: PrismaService) {}

  async crear(datos: PlanCreateInput): Promise<PlanConContratos> {
    const existente = await this.prisma.plan.findUnique({ where: { nombre: datos.nombre } });
    if (existente) {
      throw new BadRequestException(`El plan ${datos.nombre} ya existe`);
    }

    const plan = await this.prisma.plan.create({
      data: {
        nombre: datos.nombre,
        velocidadMbps: datos.velocidadMbps,
        precioMensual: String(datos.precioMensual),
      },
    });

    return this.aplanar(plan);
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: PlanConContratos[] }> {
    const [total, items] = await Promise.all([
      this.prisma.plan.count(),
      this.prisma.plan.findMany({
        orderBy: { nombre: 'asc' },
        skip: page * itemsPorPagina,
        take: itemsPorPagina,
      }),
    ]);

    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items: items.map((item) => this.aplanar(item)),
    };
  }

  async uno(id: number): Promise<PlanConContratos> {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) {
      throw new NotFoundException(`Plan no encontrado con ID ${id}`);
    }
    return this.aplanar(plan);
  }

  async actualizar(id: number, datos: PlanUpdateInput): Promise<PlanConContratos> {
    const original = await this.uno(id);

    const actualizado = await this.prisma.plan.update({
      where: { id },
      data: {
        nombre: datos.nombre ?? original.nombre,
        velocidadMbps: datos.velocidadMbps ?? original.velocidadMbps,
        precioMensual:
          datos.precioMensual === undefined ? original.precioMensual : String(datos.precioMensual),
        activo: datos.activo ?? original.activo,
      },
    });

    return this.aplanar(actualizado);
  }

  async inactivar(id: number): Promise<PlanConContratos> {
    await this.uno(id);
    const actualizado = await this.prisma.plan.update({ where: { id }, data: { activo: false } });
    return this.aplanar(actualizado);
  }

  async contarPorEstado(): Promise<{ activo: number; inactivo: number; total: number }> {
    const [activo, inactivo] = await Promise.all([
      this.prisma.plan.count({ where: { activo: true } }),
      this.prisma.plan.count({ where: { activo: false } }),
    ]);
    return { activo, inactivo, total: activo + inactivo };
  }

  private aplanar(plan: { precioMensual: { toString(): string } } & Omit<PlanConContratos, 'precioMensual'>): PlanConContratos {
    return { ...plan, precioMensual: plan.precioMensual.toString() };
  }
}
