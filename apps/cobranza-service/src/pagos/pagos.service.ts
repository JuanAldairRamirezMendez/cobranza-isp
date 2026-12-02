/* Copyright NetAndes Telecom 2026 — Pagos Service (cobranza-service) */

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { EventosService } from '../eventos/eventos.service.js';
import type { PagoRegistradoDatos } from '@cobranza/eventos';

const Decimal = Prisma.Decimal;

export type RegistrarPagoInput = {
  cobroId: number;
  monto: string;
  metodoPago: 'EFECTIVO' | 'TRANSFERENCIA' | 'YAPE' | 'PLIN' | 'TARJETA' | 'OTRO';
  referencia?: string;
  registradoPorId?: number;
};

/**
 * Registro de pagos con concurrencia segura.
 *
 * El saldo se calcula dentro de una transacción que primero bloquea la fila del
 * cobro (`SELECT ... FOR UPDATE`). Dos pagos simultáneos sobre el mismo cobro se
 * serializan: el segundo ya ve el pago del primero y no puede exceder el saldo.
 * Sin el bloqueo ambos leerían el mismo saldo y el exceso pasaría.
 */
@Injectable()
export class PagosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventos: EventosService,
  ) {}

  async registrar(datos: RegistrarPagoInput) {
    const { cobroId, monto, metodoPago, referencia, registradoPorId } = datos;
    const montoDecimal = new Decimal(monto);

    if (!montoDecimal.isFinite() || montoDecimal.lte(0)) {
      throw new BadRequestException('El monto del pago debe ser mayor a cero');
    }

    const resultado = await this.prisma.$transaction(async (tx) => {
      // Bloqueo pesimista del cobro: serializa los pagos concurrentes.
      await tx.$queryRaw`SELECT id FROM "Cobro" WHERE id = ${cobroId} FOR UPDATE`;

      const cobro = await tx.cobro.findUnique({
        where: { id: cobroId },
        include: { pagos: true },
      });

      if (!cobro) {
        throw new NotFoundException(`Cobro no encontrado con ID ${cobroId}`);
      }
      if (cobro.estado === 'PAGADO' || cobro.estado === 'ANULADO') {
        throw new BadRequestException(`No se puede registrar pago a un cobro en estado ${cobro.estado}`);
      }

      const totalPagadoPrevio = cobro.pagos.reduce((acc, p) => acc.add(p.monto), new Decimal(0));
      const saldoPendiente = cobro.monto.minus(totalPagadoPrevio);

      if (montoDecimal.gt(saldoPendiente)) {
        throw new BadRequestException(
          `El monto del pago (${montoDecimal.toString()}) supera el saldo pendiente (${saldoPendiente.toString()})`,
        );
      }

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
      const nuevoEstado = nuevoTotalPagado.equals(cobro.monto) ? 'PAGADO' : 'PARCIAL';

      const cobroActualizado = await tx.cobro.update({
        where: { id: cobroId },
        data: { estado: nuevoEstado },
      });

      return { pago, cobro: cobroActualizado };
    });

    const correlationId = `pago-${resultado.pago.id}-${cobroId}`;
    const evento: PagoRegistradoDatos = {
      pagoId: resultado.pago.id,
      cobroId,
      monto: Number(montoDecimal),
      medioPago: metodoPago,
      fecha: resultado.pago.fecha.toISOString(),
    };
    await this.eventos.emitirPagoRegistrado(evento, correlationId);

    return {
      ok: true,
      pago: { ...resultado.pago, monto: resultado.pago.monto.toFixed(2) },
      cobro: { ...resultado.cobro, monto: resultado.cobro.monto.toFixed(2) },
    };
  }

  async listarPorCobro(cobroId: number) {
    const pagos = await this.prisma.pago.findMany({
      where: { cobroId },
      orderBy: { fecha: 'desc' },
    });
    return pagos.map((p) => ({ ...p, monto: p.monto.toFixed(2) }));
  }
}
