/* Copyright NetAndes Telecom 2026 — Eventos Service (Publisher) */

import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import {
  EventoTipo,
  type ContratoActivadoDatos,
  type ContratoActualizadoDatos,
  type ContratoSuspendidoDatos,
  type EventoDatos,
  type EventoTipoValor,
  crearEvento,
} from '@cobranza/eventos';

/**
 * Publica los eventos de contrato que cobranza-service usará para mantener su
 * copia local. La conexión es tolerante a fallos: sin broker, el servicio sigue
 * atendiendo (los eventos se pierden; el outbox transaccional llega en M6).
 */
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

  async emitirContratoActivado(datos: ContratoActivadoDatos, correlationId: string): Promise<void> {
    await this.emitir(EventoTipo.CONTRATO_ACTIVADO, datos, correlationId);
  }

  async emitirContratoActualizado(datos: ContratoActualizadoDatos, correlationId: string): Promise<void> {
    await this.emitir(EventoTipo.CONTRATO_ACTUALIZADO, datos, correlationId);
  }

  async emitirContratoSuspendido(datos: ContratoSuspendidoDatos, correlationId: string): Promise<void> {
    await this.emitir(EventoTipo.CONTRATO_SUSPENDIDO, datos, correlationId);
  }
}
