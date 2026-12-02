/* Copyright NetAndes Telecom 2026 — Cobros */

import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { EnumEstadoContrato } from '../contratos/contratos.service.js';
import { EventosService } from '../eventos/eventos.service.js';
import { CobroGeneradoDatos } from '@cobranza/eventos';

export type CobroConContrato = {
  id: number;
  contratoId: number;
  periodo: string;
  monto: string;
  fechaEmision: Date;
  fechaVencimiento: Date;
  estado: 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'VENCIDO' | 'ANULADO';
  contrato: {
    id: number;
    diaVencimiento: number;
    clienteId: number;
    planId: number;
    plan: { id: number; nombre: string; precioMensual: string } | null;
    cliente: { id: number; nombres: string; documento: string } | null;
  };
};

export type GenerarCobrosInput = {
  periodo: string;
};

export type GenerarCobrosResultado = {
  generados: number;
  omitidos: number;
  errores: string[];
  cobros: { id: number; contratoId: number; periodo: string }[];
};

@Injectable()
export class CobrosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventos: EventosService,
  ) {}

  /**
   * Genera cobros mensuales para todos los contratos ACTIVOS.
   * Idempotente: no duplica si ya existe cobro para (contratoId, periodo).
   * Omite contratos SUSPENDIDO/CANCELADO.
   * Calcula fechaVencimiento según diaVencimiento (maneja meses cortos).
   */
  async generarMensual(datos: GenerarCobrosInput): Promise<GenerarCobrosResultado> {
    const { periodo } = datos;
    const errores: string[] = [];
    const cobrosGenerados: { id: number; contratoId: number; periodo: string }[] = [];
    let generados = 0;
    let omitidos = 0;

    // Validar formato periodo AAAA-MM
    if (!/^\d{4}-\d{2}$/.test(periodo)) {
      throw new BadRequestException('Formato de periodo inválido. Use AAAA-MM');
    }

    const [anio, mes] = periodo.split('-').map(Number);
    if (mes < 1 || mes > 12) {
      throw new BadRequestException('Mes inválido (1-12)');
    }

    // Debug
    console.log('DEBUG SERVICE - buscando contratos ACTIVO con enum:', EnumEstadoContrato.ACTIVO);

    // Obtener contratos ACTIVOS con sus planes y clientes
    // Usar string directo en lugar de enum por posible problema con adapter pg
    const contratos = await this.prisma.contrato.findMany({
      where: { estado: 'ACTIVO' },
      include: {
        plan: { select: { id: true, nombre: true, precioMensual: true } },
        cliente: { select: { id: true, nombres: true, documento: true } },
      },
    });

    console.log('DEBUG SERVICE - contratos encontrados:', contratos.map(c => ({ id: c.id, estado: c.estado })));

    for (const contrato of contratos) {
      try {
        // Verificar si ya existe cobro para este contrato y periodo
        const existe = await this.prisma.cobro.findUnique({
          where: { contratoId_periodo: { contratoId: contrato.id, periodo } },
        });

        if (existe) {
          omitidos++;
          continue;
        }

        // Calcular fecha de vencimiento (maneja meses cortos: 28/29/30/31)
        const diaVencimiento = contrato.diaVencimiento;
        const fechaVencimiento = this.calcularFechaVencimiento(anio, mes, diaVencimiento);

        // Crear cobro usando el precio del plan
        const nuevoCobro = await this.prisma.cobro.create({
          data: {
            contratoId: contrato.id,
            periodo,
            monto: contrato.plan.precioMensual,
            fechaVencimiento,
            estado: 'PENDIENTE',
          },
        });

        // Emitir evento CobroGenerado para notificaciones
        const correlationId = `cobro-${nuevoCobro.id}-${periodo}`;
        const eventoDatos: CobroGeneradoDatos = {
          cobroId: nuevoCobro.id,
          contratoId: contrato.id,
          periodo: nuevoCobro.periodo,
          monto: Number(contrato.plan.precioMensual),
          fechaEmision: nuevoCobro.fechaEmision.toISOString(),
          fechaVencimiento: nuevoCobro.fechaVencimiento.toISOString(),
        };
        await this.eventos.emitirCobroGenerado(eventoDatos, correlationId);

        cobrosGenerados.push({ id: nuevoCobro.id, contratoId: nuevoCobro.contratoId, periodo: nuevoCobro.periodo });
        generados++;
      } catch (error) {
        errores.push(`Contrato ${contrato.id}: ${error instanceof Error ? error.message : 'Error desconocido'}`);
      }
    }

    return { generados, omitidos, errores, cobros: cobrosGenerados };
  }

  /**
   * Calcula la fecha de vencimiento para un mes/año dado y un día de vencimiento.
   * Si el día es mayor a los días del mes, usa el último día del mes.
   */
  private calcularFechaVencimiento(anio: number, mes: number, diaVencimiento: number): Date {
    // Último día del mes objetivo
    const ultimoDiaMes = new Date(anio, mes, 0).getDate(); // new Date(anio, mes, 0) da el último día del mes anterior
    const dia = Math.min(diaVencimiento, ultimoDiaMes);

    // Crear fecha a las 23:59:59 del día de vencimiento en zona horaria local
    return new Date(anio, mes - 1, dia, 23, 59, 59, 999);
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    filtros?: { estado?: string; periodo?: string; clienteId?: number },
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: CobroConContrato[] }> {
    const donde: Record<string, unknown> = {};
    if (filtros?.estado) donde.estado = filtros.estado;
    if (filtros?.periodo) donde.periodo = filtros.periodo;
    if (filtros?.clienteId) donde.contrato = { clienteId: filtros.clienteId };

    const [total, items] = await Promise.all([
      this.prisma.cobro.count({ where: donde }),
      this.prisma.cobro.findMany({
        where: donde,
        orderBy: { fechaEmision: 'desc' },
        skip: page * itemsPorPagina,
        take: itemsPorPagina,
        include: {
          contrato: {
            include: {
              plan: { select: { id: true, nombre: true, precioMensual: true } },
              cliente: { select: { id: true, nombres: true, documento: true } },
            },
          },
        },
      }),
    ]);

    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items: items.map((item) => ({
        ...item,
        monto: item.monto.toString(),
        contrato: {
          ...item.contrato,
          plan: item.contrato.plan
            ? { ...item.contrato.plan, precioMensual: item.contrato.plan.precioMensual.toString() }
            : null,
        },
      })) as CobroConContrato[],
    };
  }

  async uno(id: number): Promise<CobroConContrato> {
    const cobro = await this.prisma.cobro.findUnique({
      where: { id },
      include: {
        contrato: {
          include: {
            plan: { select: { id: true, nombre: true, precioMensual: true } },
            cliente: { select: { id: true, nombres: true, documento: true } },
          },
        },
      },
    });

    if (!cobro) {
      throw new BadRequestException(`Cobro no encontrado con ID ${id}`);
    }

    return {
      ...cobro,
      monto: cobro.monto.toString(),
      contrato: {
        ...cobro.contrato,
        plan: cobro.contrato.plan
          ? { ...cobro.contrato.plan, precioMensual: cobro.contrato.plan.precioMensual.toString() }
          : null,
      },
    } as CobroConContrato;
  }

  async contarPorEstado(): Promise<{
    PENDIENTE: number;
    PARCIAL: number;
    PAGADO: number;
    VENCIDO: number;
    ANULADO: number;
    total: number;
  }> {
    const [PENDIENTE, PARCIAL, PAGADO, VENCIDO, ANULADO] = await Promise.all([
      this.prisma.cobro.count({ where: { estado: 'PENDIENTE' } }),
      this.prisma.cobro.count({ where: { estado: 'PARCIAL' } }),
      this.prisma.cobro.count({ where: { estado: 'PAGADO' } }),
      this.prisma.cobro.count({ where: { estado: 'VENCIDO' } }),
      this.prisma.cobro.count({ where: { estado: 'ANULADO' } }),
    ]);

    return {
      PENDIENTE: Number(PENDIENTE),
      PARCIAL: Number(PARCIAL),
      PAGADO: Number(PAGADO),
      VENCIDO: Number(VENCIDO),
      ANULADO: Number(ANULADO),
      total: Number(PENDIENTE) + Number(PARCIAL) + Number(PAGADO) + Number(VENCIDO) + Number(ANULADO),
    };
  }
}