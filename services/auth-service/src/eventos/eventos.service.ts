/* Copyright NetAndes Telecom 2026 — Eventos Service (Publisher, auth-service) */

import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import {
  EventoTipo,
  type CorreoRecuperarContrasenaDatos,
  crearEvento,
} from '@cobranza/eventos';

/**
 * Publica los eventos de auth que consume notificaciones-service.
 * Publica en el exchange compartido `cobranza` (mismo bus del sistema).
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

  /** Pide a notificaciones-service que envíe el enlace de recuperación por correo. */
  async emitirCorreoRecuperarContrasena(
    datos: CorreoRecuperarContrasenaDatos,
    correlationId: string,
  ): Promise<void> {
    if (!this.conectado) {
      this.logger.debug(`Evento ${EventoTipo.CORREO_RECUPERAR_CONTRASENA} no emitido (sin conexión RabbitMQ)`);
      return;
    }
    const evento = crearEvento(
      EventoTipo.CORREO_RECUPERAR_CONTRASENA,
      datos,
      correlationId,
    );
    this.logger.log(`Emitiendo evento: ${EventoTipo.CORREO_RECUPERAR_CONTRASENA} (${correlationId})`);
    await firstValueFrom(this.client.emit(EventoTipo.CORREO_RECUPERAR_CONTRASENA, evento));
  }
}
