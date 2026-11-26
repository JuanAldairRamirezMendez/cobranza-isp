/* Copyright NetAndes Telecom 2026 — Contratos (monolito modular) */

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export enum EnumEstadoContrato {
  ACTIVO = 'ACTIVO',
  SUSPENDIDO = 'SUSPENDIDO',
  CANCELADO = 'CANCELADO',
}

export type ContratoConPlanYCliente = {
  id: number;
  clienteId: number;
  planId: number;
  fechaAlta: Date;
  diaVencimiento: number;
  estado: EnumEstadoContrato;
  cliente: { id: number; nombres: string };
  plan: { id: number; nombre: string } | null;
};

export type ContratoCreateInput = {
  clienteId: number;
  planId: number;
  diaVencimiento: number;
};

@Injectable()
export class ContratosService {
  constructor(private readonly prisma: PrismaService) {}

  async crear(
    datos: ContratoCreateInput,
  ): Promise<ContratoConPlanYCliente> {
    const plan = await this.prisma.plan.findUnique({ where: { id: datos.planId } });

    if (!plan) {
      throw new NotFoundException(`Plan con ID ${datos.planId} no existe`);
    }

    if (!plan.activo) {
      throw new Error(`El plan "${plan.nombre}" ya no está activo`);
    }

    const cliente = await this.prisma.cliente.findUnique({ where: { id: datos.clienteId } });

    if (!cliente || !cliente.activo) {
      throw new NotFoundException(`Cliente con ID ${datos.clienteId} no existe o está inactivo`);
    }

    const contrato = await this.prisma.contrato.create({
      data: {
        planId: datos.planId,
        clienteId: datos.clienteId,
        diaVencimiento: datos.diaVencimiento ?? 30,
        estado: EnumEstadoContrato.ACTIVO,
      },
      include: { cliente: { select: { id: true, nombres: true } }, plan: { select: { id: true, nombre: true } } },
    });

    return contrato as ContratoConPlanYCliente;
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    filtros?: { estado?: EnumEstadoContrato },
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: ContratoConPlanYCliente[] }> {
    const donde: any = {};
    if (filtros?.estado) donde.estado = filtros.estado;

    const total = await this.prisma.contrato.count({ where: donde });

    const items = await this.prisma.contrato.findMany({
      where: donde || {},
      orderBy: { fechaAlta: 'desc' },
      skip: page * itemsPorPagina,
      take: itemsPorPagina,
      include: { cliente: { select: { id: true, nombres: true } }, plan: { select: { id: true, nombre: true, activo: true } } },
    });

    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items: items as ContratoConPlanYCliente[],
    };
  }

  async uno(id: number): Promise<ContratoConPlanYCliente> {
    const contrato = await this.prisma.contrato.findUnique({ where: { id }, include: { cliente: true, plan: true } });
    if (!contrato) {
      throw new NotFoundException(`Contrato no encontrado con ID ${id}`);
    }
    return contrato as ContratoConPlanYCliente;
  }

  async suspender(id: number): Promise<ContratoConPlanYCliente> {
    const original = await this.uno(id);

    await this.prisma.contrato.update({ where: { id }, data: { estado: EnumEstadoContrato.SUSPENDIDO } });

    return this.uno(id);
  }

  async cambiarEstado(
    id: number,
    nuevoEstado: EnumEstadoContrato,
  ): Promise<ContratoConPlanYCliente> {
    const original = await this.uno(id);

    if (original.estado === EnumEstadoContrato.CANCELADO) {
      throw new Error(`No se puede cambiar de estado de un contrato cancelado`);
    }

    await this.prisma.contrato.update({ where: { id }, data: { estado: nuevoEstado } });

    return this.uno(id);
  }

  async contarPorEstado(): Promise<{ ACTIVO: number; SUSPENDIDO: number; CANCELADO: number; total: number }> {
    const [ACTIVO, SUSPENDIDO, CANCELADO] = await Promise.all([
      this.prisma.contrato.count({ where: { estado: EnumEstadoContrato.ACTIVO } }),
      this.prisma.contrato.count({ where: { estado: EnumEstadoContrato.SUSPENDIDO } }),
      this.prisma.contrato.count({ where: { estado: EnumEstadoContrato.CANCELADO } }),
    ]);

    const total = await this.prisma.contrato.count();

    return { ACTIVO: Number(ACTIVO), SUSPENDIDO: Number(SUSPENDIDO), CANCELADO: Number(CANCELADO), total: Number(total) };
  }
}
