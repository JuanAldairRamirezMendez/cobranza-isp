/* Copyright NetAndes Telecom 2026 — Pagos Service */

import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
const Decimal = Prisma.Decimal;
import { MedioPago } from '../generated/prisma/client.js';
import { EventosService } from '../eventos/eventos.service.js';
import { PagoRegistradoDatos } from '@cobranza/eventos';

export type RegistrarPagoInput = {
  cobroId: number;
  monto: string;
  metodoPago: MedioPago;
  referencia?: string;
  registradoPorId?: number;
};

@Injectable()
export class PagosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventos: EventosService,
  ) {}

  async registrar(datos: RegistrarPagoInput) {
    const { cobroId, monto, metodoPago, referencia, registradoPorId } = datos;
    const montoDecimal = new Decimal(monto);

    if (montoDecimal.lte(0)) {
      throw new BadRequestException('El monto del pago debe ser mayor a cero');
    }

    // Buscar el cobro con su contrato
    const cobro = await this.prisma.cobro.findUnique({
      where: { id: cobroId },
      include: {
        pagos: true,
      },
    });

    if (!cobro) {
      throw new NotFoundException(`Cobro no encontrado con ID ${cobroId}`);
    }

    if (cobro.estado === 'PAGADO' || cobro.estado === 'ANULADO') {
      throw new BadRequestException(`No se puede registrar pago a un cobro en estado ${cobro.estado}`);
    }

    // Calcular total pagado hasta el momento
    const totalPagadoPrevio = cobro.pagos.reduce(
      (acc, p) => acc.add(p.monto),
      new Decimal(0),
    );

    const saldoPendiente = cobro.monto.minus(totalPagadoPrevio);

    if (montoDecimal.gt(saldoPendiente)) {
      throw new BadRequestException(
        `El monto del pago (${montoDecimal.toString()}) supera el saldo pendiente (${saldoPendiente.toString()})`,
      );
    }

    // Registrar pago y actualizar estado del cobro en transacción
    const [pagoCreado, cobroActualizado] = await this.prisma.$transaction(async (tx) => {
      const pago = await tx.pago.create({
        data: {
          cobroId,
          monto: montoDecimal,
          medioPago: metodoPago,
          referencia,
          usuarioId: registradoPorId,
        },
      });

      const nuevoTotalPagado = totalPagadoPrevio.add(montoDecimal);
      let nuevoEstado: 'PENDIENTE' | 'PARCIAL' | 'PAGADO' = 'PARCIAL';

      if (nuevoTotalPagado.equals(cobro.monto)) {
        nuevoEstado = 'PAGADO';
      }

      const cobroUp = await tx.cobro.update({
        where: { id: cobroId },
        data: { estado: nuevoEstado },
      });

      return [pago, cobroUp];
    });

    // Emitir evento PagoRegistrado para notificaciones
    const correlationId = `pago-${pagoCreado.id}-${cobroId}`;
    const eventoDatos: PagoRegistradoDatos = {
      pagoId: pagoCreado.id,
      cobroId,
      monto: Number(montoDecimal),
      medioPago: metodoPago,
      fecha: pagoCreado.fecha.toISOString(),
    };
    await this.eventos.emitirPagoRegistrado(eventoDatos, correlationId);

    return {
      ok: true,
      pago: {
        ...pagoCreado,
        monto: pagoCreado.monto.toFixed(2),
      },
      cobro: {
        ...cobroActualizado,
        monto: cobroActualizado.monto.toFixed(2),
      },
    };
  }

  async listarPorCobro(cobroId: number) {
    const pagos = await this.prisma.pago.findMany({
      where: { cobroId },
      orderBy: { fecha: 'desc' },
    });

    return pagos.map((p) => ({
      ...p,
      monto: p.monto.toFixed(2),
    }));
  }
}
