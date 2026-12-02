/* Copyright NetAndes Telecom 2026 — Contratos Service */

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EventosService } from '../eventos/eventos.service.js';

export const EnumEstadoContrato = {
  ACTIVO: 'ACTIVO',
  SUSPENDIDO: 'SUSPENDIDO',
  CANCELADO: 'CANCELADO',
} as const;

export type EnumEstadoContrato = (typeof EnumEstadoContrato)[keyof typeof EnumEstadoContrato];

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

const ESTADOS_VALIDOS = new Set<string>(Object.values(EnumEstadoContrato));

@Injectable()
export class ContratosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventos: EventosService,
  ) {}

  async crear(datos: ContratoCreateInput): Promise<ContratoConPlanYCliente> {
    const plan = await this.prisma.plan.findUnique({ where: { id: datos.planId } });
    if (!plan) {
      throw new NotFoundException(`Plan con ID ${datos.planId} no existe`);
    }
    if (!plan.activo) {
      throw new BadRequestException(`El plan "${plan.nombre}" ya no está activo`);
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
      include: {
        cliente: { select: { id: true, nombres: true } },
        plan: { select: { id: true, nombre: true } },
      },
    });

    await this.eventos.emitirContratoActivado(
      {
        contratoId: contrato.id,
        clienteId: contrato.clienteId,
        planId: contrato.planId,
        fechaAlta: contrato.fechaAlta.toISOString(),
        diaVencimiento: contrato.diaVencimiento,
        precioMensual: Number(plan.precioMensual),
      },
      `contrato-${contrato.id}-alta`,
    );

    return contrato as ContratoConPlanYCliente;
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    filtros?: { estado?: EnumEstadoContrato },
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: ContratoConPlanYCliente[] }> {
    const donde = filtros?.estado ? { estado: filtros.estado } : {};

    const [total, items] = await Promise.all([
      this.prisma.contrato.count({ where: donde }),
      this.prisma.contrato.findMany({
        where: donde,
        orderBy: { fechaAlta: 'desc' },
        skip: page * itemsPorPagina,
        take: itemsPorPagina,
        include: {
          cliente: { select: { id: true, nombres: true } },
          plan: { select: { id: true, nombre: true, activo: true } },
        },
      }),
    ]);

    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items: items as ContratoConPlanYCliente[],
    };
  }

  async uno(id: number): Promise<ContratoConPlanYCliente> {
    const contrato = await this.prisma.contrato.findUnique({
      where: { id },
      include: { cliente: true, plan: true },
    });
    if (!contrato) {
      throw new NotFoundException(`Contrato no encontrado con ID ${id}`);
    }
    return contrato as ContratoConPlanYCliente;
  }

  async suspender(id: number): Promise<ContratoConPlanYCliente> {
    return this.cambiarEstado(id, EnumEstadoContrato.SUSPENDIDO);
  }

  async cambiarEstado(id: number, nuevoEstado: EnumEstadoContrato): Promise<ContratoConPlanYCliente> {
    if (!ESTADOS_VALIDOS.has(nuevoEstado)) {
      throw new BadRequestException(`Estado de contrato inválido: ${nuevoEstado}`);
    }

    const original = await this.prisma.contrato.findUnique({
      where: { id },
      include: { plan: { select: { precioMensual: true } } },
    });
    if (!original) {
      throw new NotFoundException(`Contrato no encontrado con ID ${id}`);
    }
    if (original.estado === EnumEstadoContrato.CANCELADO) {
      throw new BadRequestException('No se puede cambiar el estado de un contrato cancelado');
    }

    const actualizado = await this.prisma.contrato.update({
      where: { id },
      data: { estado: nuevoEstado },
      include: {
        cliente: { select: { id: true, nombres: true } },
        plan: { select: { id: true, nombre: true } },
      },
    });

    if (nuevoEstado === EnumEstadoContrato.SUSPENDIDO) {
      await this.eventos.emitirContratoSuspendido(
        { contratoId: id, clienteId: actualizado.clienteId },
        `contrato-${id}-suspension`,
      );
    } else {
      await this.eventos.emitirContratoActualizado(
        {
          contratoId: id,
          clienteId: actualizado.clienteId,
          planId: actualizado.planId,
          diaVencimiento: actualizado.diaVencimiento,
          estado: nuevoEstado,
          precioMensual: Number(original.plan.precioMensual),
        },
        `contrato-${id}-actualizacion-${nuevoEstado.toLowerCase()}`,
      );
    }

    return actualizado as ContratoConPlanYCliente;
  }

  async contarPorEstado(): Promise<{
    ACTIVO: number;
    SUSPENDIDO: number;
    CANCELADO: number;
    total: number;
  }> {
    const [ACTIVO, SUSPENDIDO, CANCELADO] = await Promise.all([
      this.prisma.contrato.count({ where: { estado: EnumEstadoContrato.ACTIVO } }),
      this.prisma.contrato.count({ where: { estado: EnumEstadoContrato.SUSPENDIDO } }),
      this.prisma.contrato.count({ where: { estado: EnumEstadoContrato.CANCELADO } }),
    ]);
    return { ACTIVO, SUSPENDIDO, CANCELADO, total: ACTIVO + SUSPENDIDO + CANCELADO };
  }

  /**
   * Ficha para consultas internas de cobranza (incluye datos de contacto para
   * recordatorios). No se expone por el gateway: solo por /interno con token.
   */
  async ficha(id: number) {
    const contrato = await this.prisma.contrato.findUnique({
      where: { id },
      include: {
        plan: { select: { id: true, nombre: true, precioMensual: true } },
        cliente: {
          select: { id: true, nombres: true, documento: true, correo: true, telefono: true },
        },
      },
    });
    if (!contrato) {
      throw new NotFoundException(`Contrato no encontrado con ID ${id}`);
    }
    return {
      contratoId: contrato.id,
      estado: contrato.estado,
      diaVencimiento: contrato.diaVencimiento,
      plan: { ...contrato.plan, precioMensual: contrato.plan.precioMensual.toString() },
      cliente: contrato.cliente,
    };
  }

  async contratosActivos() {
    const contratos = await this.prisma.contrato.findMany({
      where: { estado: EnumEstadoContrato.ACTIVO },
      select: { id: true, clienteId: true, planId: true, diaVencimiento: true },
    });
    return contratos;
  }
}
