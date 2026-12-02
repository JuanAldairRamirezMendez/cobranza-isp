/* Copyright NetAndes Telecom 2026 — Cobros Service (cobranza-service) */

import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { EventosService } from '../eventos/eventos.service.js';
import { ClientesClient } from '../clientes/clientes.client.js';
import type { CobroGeneradoDatos } from '@cobranza/eventos';

const Decimal = Prisma.Decimal;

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
  private readonly logger = new Logger(CobrosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventos: EventosService,
    private readonly clientes: ClientesClient,
  ) {}

  /**
   * Genera cobros mensuales para todos los contratos ACTIVOS de la copia local.
   * Idempotente: la restricción única (contratoId, periodo) evita duplicados,
   * incluso si dos ejecuciones corren a la vez (la perdedora registra "omitido").
   * Calcula fechaVencimiento según diaVencimiento (maneja meses cortos).
   */
  async generarMensual(datos: GenerarCobrosInput): Promise<GenerarCobrosResultado> {
    const { periodo } = datos;
    if (!/^\d{4}-\d{2}$/.test(periodo)) {
      throw new BadRequestException('Formato de periodo inválido. Use AAAA-MM');
    }
    const [anio, mes] = periodo.split('-').map(Number);
    if (mes < 1 || mes > 12) {
      throw new BadRequestException('Mes inválido (1-12)');
    }

    const contratos = await this.prisma.contrato.findMany({ where: { estado: 'ACTIVO' } });
    const errores: string[] = [];
    const cobrosGenerados: { id: number; contratoId: number; periodo: string }[] = [];
    let generados = 0;
    let omitidos = 0;

    for (const contrato of contratos) {
      try {
        const precio = await this.resolverPrecio(contrato);
        if (precio === null) {
          errores.push(`Contrato ${contrato.id}: sin precio de plan disponible`);
          continue;
        }

        const fechaVencimiento = this.calcularFechaVencimiento(anio, mes, contrato.diaVencimiento);
        const nuevoCobro = await this.prisma.cobro.create({
          data: {
            contratoId: contrato.id,
            periodo,
            monto: precio,
            fechaVencimiento,
            estado: 'PENDIENTE',
          },
        });

        const correlationId = `cobro-${nuevoCobro.id}-${periodo}`;
        const evento: CobroGeneradoDatos = {
          cobroId: nuevoCobro.id,
          contratoId: contrato.id,
          periodo,
          monto: Number(precio),
          fechaEmision: nuevoCobro.fechaEmision.toISOString(),
          fechaVencimiento: nuevoCobro.fechaVencimiento.toISOString(),
        };
        await this.eventos.emitirCobroGenerado(evento, correlationId);

        cobrosGenerados.push({ id: nuevoCobro.id, contratoId: contrato.id, periodo });
        generados++;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          omitidos++;
          continue;
        }
        errores.push(`Contrato ${contrato.id}: ${error instanceof Error ? error.message : 'Error desconocido'}`);
      }
    }

    return { generados, omitidos, errores, cobros: cobrosGenerados };
  }

  /**
   * La copia local guarda el precio del contrato desde el evento de clientes.
   * Si llega en cero (contrato copiado antes de M3/M4), se consulta la ficha.
   */
  private async resolverPrecio(contrato: {
    id: number;
    precioMensual: Prisma.Decimal;
  }): Promise<Prisma.Decimal | null> {
    if (contrato.precioMensual.gt(0)) {
      return contrato.precioMensual;
    }
    const ficha = await this.clientes.ficha(contrato.id);
    if (!ficha) {
      return null;
    }
    return new Decimal(ficha.plan.precioMensual);
  }

  private calcularFechaVencimiento(anio: number, mes: number, diaVencimiento: number): Date {
    const ultimoDiaMes = new Date(anio, mes, 0).getDate();
    const dia = Math.min(diaVencimiento, ultimoDiaMes);
    return new Date(anio, mes - 1, dia, 23, 59, 59, 999);
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    filtros?: { estado?: string; periodo?: string; clienteId?: number },
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: CobroConContrato[] }> {
    const donde: Prisma.CobroWhereInput = {};
    if (filtros?.estado) donde.estado = filtros.estado as Prisma.EnumEstadoCobroFilter['equals'];
    if (filtros?.periodo) donde.periodo = filtros.periodo;
    if (filtros?.clienteId) donde.contrato = { clienteId: filtros.clienteId };

    const [total, items] = await Promise.all([
      this.prisma.cobro.count({ where: donde }),
      this.prisma.cobro.findMany({
        where: donde,
        orderBy: { fechaEmision: 'desc' },
        skip: page * itemsPorPagina,
        take: itemsPorPagina,
        include: { contrato: true },
      }),
    ]);

    const fichas = await this.clientes.fichas(items.map((item) => item.contratoId));

    return {
      pagina: page + 1,
      totalItems: total,
      itemsPorPagina: items.length,
      items: items.map((item) => this.componer(item, fichas)),
    };
  }

  async uno(id: number): Promise<CobroConContrato> {
    const cobro = await this.prisma.cobro.findUnique({
      where: { id },
      include: { contrato: true },
    });
    if (!cobro) {
      throw new BadRequestException(`Cobro no encontrado con ID ${id}`);
    }
    const fichas = await this.clientes.fichas([cobro.contratoId]);
    return this.componer(cobro, fichas);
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
      PENDIENTE,
      PARCIAL,
      PAGADO,
      VENCIDO,
      ANULADO,
      total: PENDIENTE + PARCIAL + PAGADO + VENCIDO + ANULADO,
    };
  }

  private componer(
    cobro: Prisma.CobroGetPayload<{ include: { contrato: true } }>,
    fichas: Map<number, import('../clientes/clientes.client.js').FichaContrato>,
  ): CobroConContrato {
    const ficha = fichas.get(cobro.contratoId);
    return {
      id: cobro.id,
      contratoId: cobro.contratoId,
      periodo: cobro.periodo,
      monto: cobro.monto.toFixed(2),
      fechaEmision: cobro.fechaEmision,
      fechaVencimiento: cobro.fechaVencimiento,
      estado: cobro.estado,
      contrato: {
        id: cobro.contrato.id,
        diaVencimiento: cobro.contrato.diaVencimiento,
        clienteId: cobro.contrato.clienteId,
        planId: cobro.contrato.planId,
        plan: ficha
          ? {
              id: ficha.plan.id,
              nombre: ficha.plan.nombre,
              precioMensual: ficha.plan.precioMensual,
            }
          : null,
        cliente: ficha
          ? {
              id: ficha.cliente.id,
              nombres: ficha.cliente.nombres,
              documento: ficha.cliente.documento,
            }
          : null,
      },
    };
  }
}
