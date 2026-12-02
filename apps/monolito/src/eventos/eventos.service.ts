/* Copyright NetAndes Telecom 2026 — Eventos Service (Publisher) */

import { Injectable, Inject, Logger } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import {
  EventoTipo,
  CobroGeneradoDatos,
  PagoRegistradoDatos,
  CobroVencidoDatos,
  RecordatorioRequeridoDatos,
  EventoDatos,
  EventoTipoValor,
  crearEvento,
} from '@cobranza/eventos';

@Injectable()
export class EventosService {
  private readonly logger = new Logger(EventosService.name);
  private conectado = false;

  constructor(@Inject('EVENTOS_CLIENT') private readonly client: ClientProxy) {}

  async onModuleInit() {
    try {
      await this.client.connect();
      this.conectado = true;
      this.logger.log('Conectado a RabbitMQ para publicación de eventos');
    } catch (error) {
      this.logger.warn(`No se pudo conectar a RabbitMQ (eventos deshabilitados): ${error instanceof Error ? error.message : 'desconocido'}`);
      this.conectado = false;
    }
  }

  async onModuleDestroy() {
    if (this.conectado) {
      await this.client.close();
    }
  }

  private async emitir(tipo: EventoTipoValor, datos: EventoDatos, correlationId: string) {
    if (!this.conectado) {
      this.logger.debug(`Evento ${tipo} no emitido (sin conexión RabbitMQ): ${correlationId}`);
      return;
    }
    const evento = crearEvento(tipo, datos as any, correlationId);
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

  async emitirRecordatorioRequerido(datos: RecordatorioRequeridoDatos, correlationId: string): Promise<void> {
    await this.emitir(EventoTipo.RECORDATORIO_REQUERIDO, datos, correlationId);
  }
}