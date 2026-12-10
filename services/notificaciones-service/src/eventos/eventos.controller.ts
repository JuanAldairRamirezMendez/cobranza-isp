/* Copyright NetAndes Telecom 2026 — Eventos Controller (Consumer RabbitMQ) */

import { Controller } from '@nestjs/common';
import { EventPattern, Payload, Ctx } from '@nestjs/microservices';
import { NotificacionesService } from '../notificaciones/notificaciones.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  EventoTipo,
  RecordatorioRequeridoDatos,
  CobroGeneradoDatos,
  PagoRegistradoDatos,
  CobroVencidoDatos,
  CorreoRecuperarContrasenaDatos,
} from '@cobranza/eventos';

@Controller()
export class EventosController {
  constructor(
    private readonly notificaciones: NotificacionesService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Deduplicación idempotente: si el evento (identificado por su UUID) ya fue
   * procesado, se ignora. NestJS (ServerRMQ) ackea automáticamente tras un
   * handler exitoso; con `nackOnInternalError: true` (main.ts) un fallo aquí
   * nackea y reenvía el mensaje a la DLQ.
   */
  private async procesarSiNoDuplicado(
    evento: { id?: string; tipo: string },
    handler: () => Promise<void>,
  ) {
    const eventoId = evento.id ?? 'unknown';
    const existe = await this.prisma.eventoProcesado.findUnique({ where: { id: eventoId } });
    if (existe) {
      console.log(`[Eventos] Evento duplicado ignorado: ${eventoId}`);
      return;
    }
    await handler();
    await this.prisma.eventoProcesado.create({ data: { id: eventoId, tipo: evento.tipo } });
  }

  @EventPattern(EventoTipo.COBRO_GENERADO)
  async manejarCobroGenerado(
    @Payload() evento: { id?: string; tipo: string; datos: CobroGeneradoDatos },
    @Ctx() _context: unknown,
  ) {
    console.log(`[Eventos] CobroGenerado recibido:`, evento.datos);
    await this.procesarSiNoDuplicado(evento, async () => {
      // Cuando se genera un cobro, programar recordatorio PREVIO_3_DIAS
      await this.notificaciones.crearRecordatorioSiNoExiste(
        evento.datos.cobroId,
        'PREVIO_3_DIAS',
        evento.datos.fechaVencimiento,
      );
    });
  }

  @EventPattern(EventoTipo.PAGO_REGISTRADO)
  async manejarPagoRegistrado(
    @Payload() evento: { id?: string; tipo: string; datos: PagoRegistradoDatos },
    @Ctx() _context: unknown,
  ) {
    console.log(`[Eventos] PagoRegistrado recibido:`, evento.datos);
    await this.procesarSiNoDuplicado(evento, async () => {
      // Al registrar pago, cancelar recordatorios pendientes de ese cobro
      await this.notificaciones.cancelarRecordatoriosPendientes(evento.datos.cobroId);
      // Demo AWS: dejar una copia del comprobante en S3 (best-effort).
      await this.notificaciones.registrarComprobantePago(evento.datos);
    });
  }

  @EventPattern(EventoTipo.COBRO_VENCIDO)
  async manejarCobroVencido(
    @Payload() evento: { id?: string; tipo: string; datos: CobroVencidoDatos },
    @Ctx() _context: unknown,
  ) {
    console.log(`[Eventos] CobroVencido recibido:`, evento.datos);
    await this.procesarSiNoDuplicado(evento, async () => {
      console.log(`[Eventos] Cobro ${evento.datos.cobroId} vencido hace ${evento.datos.diasVencido} días`);
    });
  }

  @EventPattern(EventoTipo.RECORDATORIO_REQUERIDO)
  async manejarRecordatorioRequerido(
    @Payload() evento: { id?: string; tipo: string; datos: RecordatorioRequeridoDatos },
    @Ctx() _context: unknown,
  ) {
    console.log(`[Eventos] RecordatorioRequerido recibido:`, evento.datos);
    await this.procesarSiNoDuplicado(evento, async () => {
      await this.notificaciones.crearRecordatorioSiNoExiste(
        evento.datos.cobroId,
        evento.datos.tipo,
        evento.datos.fechaVencimiento,
      );
    });
  }

  @EventPattern(EventoTipo.CORREO_RECUPERAR_CONTRASENA)
  async manejarCorreoRecuperarContrasena(
    @Payload() evento: { id?: string; tipo: string; datos: CorreoRecuperarContrasenaDatos },
    @Ctx() _context: unknown,
  ) {
    console.log(`[Eventos] CorreoRecuperarContrasena recibido para ${evento.datos.correo}`);
    await this.procesarSiNoDuplicado(evento, async () => {
      await this.notificaciones.registrarCorreoRecuperacion(evento.datos);
    });
  }
}
