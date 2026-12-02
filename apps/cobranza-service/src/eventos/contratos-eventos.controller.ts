/* Copyright NetAndes Telecom 2026 — Consumidor de eventos de contrato */

import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import {
  EventoTipo,
  type ContratoActivadoDatos,
  type ContratoActualizadoDatos,
  type ContratoSuspendidoDatos,
} from '@cobranza/eventos';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

type EventoRecibido<T> = { id?: string; tipo: string; datos: T };

/**
 * Mantiene la copia local de contratos a partir de los eventos de
 * clientes-service. Los consumidores son idempotentes: el UUID del evento se
 * guarda en la misma transacción que el cambio, así un reenvío no duplica ni
 * pisa datos.
 */
@Controller()
export class ContratosEventosController {
  private readonly logger = new Logger(ContratosEventosController.name);

  constructor(private readonly prisma: PrismaService) {}

  @EventPattern(EventoTipo.CONTRATO_ACTIVADO)
  async contratoActivado(@Payload() evento: EventoRecibido<ContratoActivadoDatos>): Promise<void> {
    await this.procesar(evento, async (tx) => {
      const datos = {
        clienteId: evento.datos.clienteId,
        planId: evento.datos.planId,
        fechaAlta: new Date(evento.datos.fechaAlta),
        diaVencimiento: evento.datos.diaVencimiento,
        estado: 'ACTIVO' as const,
        precioMensual: evento.datos.precioMensual ?? 0,
      };
      await tx.contrato.upsert({
        where: { id: evento.datos.contratoId },
        create: { id: evento.datos.contratoId, ...datos },
        update: datos,
      });
    });
  }

  @EventPattern(EventoTipo.CONTRATO_ACTUALIZADO)
  async contratoActualizado(@Payload() evento: EventoRecibido<ContratoActualizadoDatos>): Promise<void> {
    await this.procesar(evento, async (tx) => {
      const id = evento.datos.contratoId;
      const actual = await tx.contrato.findUnique({ where: { id } });
      if (!actual) {
        if (evento.datos.clienteId === undefined || evento.datos.planId === undefined) {
          this.logger.warn(`Contrato ${id} no existe en la copia local; se omite la actualización`);
          return;
        }
        await tx.contrato.create({
          data: {
            id,
            clienteId: evento.datos.clienteId,
            planId: evento.datos.planId,
            diaVencimiento: evento.datos.diaVencimiento ?? 1,
            estado: evento.datos.estado ?? 'ACTIVO',
            precioMensual: evento.datos.precioMensual ?? 0,
          },
        });
        return;
      }
      await tx.contrato.update({
        where: { id },
        data: {
          clienteId: evento.datos.clienteId,
          planId: evento.datos.planId,
          diaVencimiento: evento.datos.diaVencimiento,
          estado: evento.datos.estado,
          precioMensual: evento.datos.precioMensual,
        },
      });
    });
  }

  @EventPattern(EventoTipo.CONTRATO_SUSPENDIDO)
  async contratoSuspendido(@Payload() evento: EventoRecibido<ContratoSuspendidoDatos>): Promise<void> {
    await this.procesar(evento, async (tx) => {
      const id = evento.datos.contratoId;
      const actual = await tx.contrato.findUnique({ where: { id } });
      if (!actual) {
        this.logger.warn(`Contrato ${id} no existe en la copia local; se omite la suspensión`);
        return;
      }
      await tx.contrato.update({ where: { id }, data: { estado: 'SUSPENDIDO' } });
    });
  }

  private async procesar(
    evento: EventoRecibido<unknown>,
    handler: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    const identificador = evento.id;
    if (!identificador) {
      this.logger.warn(`Evento ${evento.tipo} sin id; se procesa sin deduplicación`);
      await this.prisma.$transaction((tx) => handler(tx));
      return;
    }

    const existente = await this.prisma.eventoProcesado.findUnique({ where: { id: identificador } });
    if (existente) {
      this.logger.debug(`Evento duplicado ignorado: ${identificador}`);
      return;
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await handler(tx);
        await tx.eventoProcesado.create({ data: { id: identificador, tipo: evento.tipo } });
      });
    } catch (error) {
      // Carrera entre dos entregas del mismo evento: la segunda choca con la
      // clave única de EventoProcesado y revierte su transacción.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        this.logger.debug(`Evento duplicado ignorado (carrera): ${identificador}`);
        return;
      }
      throw error;
    }
  }
}
