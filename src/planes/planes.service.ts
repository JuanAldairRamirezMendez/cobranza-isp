/* Copyright NetAndes Telecom 2026 — Planes */

import { Injectable, NotFoundException } from '@nestjs/common';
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
      throw new Error(`El plan ${datos.nombre} ya existe`);
    }

    const precio = typeof datos.precioMensual === 'number'
      ? String(datos.precioMensual)
      : String(datos.precioMensual);

    const plan = await this.prisma.plan.create({
      data: { nombre: datos.nombre, velocidadMbps: datos.velocidadMbps, precioMensual: precio },
    });

    return { ...plan, precioMensual: plan.precioMensual.toString() } as PlanConContratos;
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: PlanConContratos[] }> {
    const total = await this.prisma.plan.count();

    const items = await this.prisma.plan.findMany({
      orderBy: { nombre: 'asc' },
      skip: page * itemsPorPagina,
      take: itemsPorPagina,
    });

    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items: items.map((item) => ({ ...item, precioMensual: item.precioMensual.toString() })) as PlanConContratos[],
    };
  }

  async uno(id: number): Promise<PlanConContratos> {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan) {
      throw new NotFoundException(`Plan no encontrado con ID ${id}`);
    }
    return { ...plan, precioMensual: plan.precioMensual.toString() } as PlanConContratos;
  }

  async actualizar(id: number, datos: PlanUpdateInput): Promise<PlanConContratos> {
    const original = await this.uno(id);

    const precio = typeof datos.precioMensual === 'number'
      ? String(datos.precioMensual)
      : String(datos.precioMensual ?? original.precioMensual);

    const actualizado = await this.prisma.plan.update({
      where: { id },
      data: { ...datos, precioMensual: precio },
    });

    return { ...actualizado, precioMensual: actualizado.precioMensual.toString() } as PlanConContratos;
  }

  async inactivar(id: number): Promise<PlanConContratos> {
    const original = await this.uno(id);

    const actualizado = await this.prisma.plan.update({
      where: { id },
      data: { activo: false },
    });

    return { ...actualizado, precioMensual: actualizado.precioMensual.toString() } as PlanConContratos;
  }

  async contarPorEstado(): Promise<{ activo: number; inactivo: number; total: number }> {
    const [activo, inactivo] = await Promise.all([
      this.prisma.plan.count({ where: { activo: true } }),
      this.prisma.plan.count({ where: { activo: false } }),
    ]);
    return { activo: Number(activo), inactivo: Number(inactivo), total: Number(activo) + Number(inactivo) };
  }
}
