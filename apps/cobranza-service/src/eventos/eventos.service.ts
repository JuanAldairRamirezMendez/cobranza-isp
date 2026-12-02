/* Copyright NetAndes Telecom 2026 — Eventos Service (Publisher) */

import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import {
  EventoTipo,
  type CobroGeneradoDatos,
  type CobroVencidoDatos,
  type EventoDatos,
  type EventoTipoValor,
  type PagoRegistradoDatos,
  type RecordatorioRequeridoDatos,
  crearEvento,
} from '@cobranza/eventos';

/** Publica los eventos de cobranza que consume notificaciones-service. */
@Injectable()
export class EventosService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventosService.name);
  private conectado = false;

  constructor(@Inject('EVENTOS_CLIENT') private readonly client: ClientProxy) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();
      this.conectado = true;
      this.logger.log('Conectado a RabbitMQ para publicación de eventos');
    } catch (error) {
      this.logger.warn(
        `No se pudo conectar a RabbitMQ (eventos deshabilitados): ${
          error instanceof Error ? error.message : 'desconocido'
        }`,
      );
      this.conectado = false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.conectado) {
      await this.client.close();
    }
  }

  private async emitir(tipo: EventoTipoValor, datos: EventoDatos, correlationId: string): Promise<void> {
    if (!this.conectado) {
      this.logger.debug(`Evento ${tipo} no emitido (sin conexión RabbitMQ): ${correlationId}`);
      return;
    }
    const evento = crearEvento(tipo, datos as EventoDatos, correlationId);
    this.logger.log(`Emitiendo evento: ${tipo} (${correlationId})`);
    await firstValueFrom(this.client.emit(tipo, evento));
  }

  async emitirCobroGenerado(datos: CobroGeneradoDatos, correlationId: string): Promise<void> {
    await this.emitir(EventoTipo.COBRO_GENERADO, datos, correlationId);
  }

  async emitirPagoRegistrado(datos: PagoRegistradoDatos, correlationId: string): Promise<void> {
    await this.emitir(EventoTipo.PAGO_REGISTRADO, datos, correlationId);
  }

  async emitirCobroVencido(datos: CobroVencidoDatos, correlationId: string): Promise<void> {
    await this.emitir(EventoTipo.COBRO_VENCIDO, datos, correlationId);
  }

  async emitirRecordatorioRequerido(
    datos: RecordatorioRequeridoDatos,
    correlationId: string,
  ): Promise<void> {
    await this.emitir(EventoTipo.RECORDATORIO_REQUERIDO, datos, correlationId);
  }
}
