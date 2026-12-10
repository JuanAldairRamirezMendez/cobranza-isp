/* Copyright NetAndes Telecom 2026 — Notificaciones Service */

import { Injectable, Logger } from '@nestjs/common';
import type { PagoRegistradoDatos, CorreoRecuperarContrasenaDatos } from '@cobranza/eventos';
import { PrismaService } from '../prisma/prisma.service.js';
import type { TipoRecordatorio } from '../generated/prisma/client.js';
import { AwsDemoService } from '../aws/aws-demo.service.js';

export interface RecordatorioInput {
  cobroId: number;
  tipo: TipoRecordatorio;
  fechaVencimiento: string;
}

@Injectable()
export class NotificacionesService {
  private readonly logger = new Logger(NotificacionesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aws: AwsDemoService,
  ) {}

  async crearRecordatorioSiNoExiste(
    cobroId: number,
    tipo: TipoRecordatorio,
    _fechaVencimiento: string,
  ): Promise<void> {
    const existe = await this.prisma.recordatorio.findUnique({
      where: { cobroId_tipo: { cobroId, tipo } },
    });

    if (existe) {
      this.logger.log(`Recordatorio ya existe: cobroId=${cobroId}, tipo=${tipo}`);
      return;
    }

    await this.prisma.recordatorio.create({
      data: {
        cobroId,
        tipo,
        canal: 'CORREO',
        resultado: 'SIMULADO', // Simulado por defecto
        detalle: `Recordatorio ${tipo} programado para cobro ${cobroId}`,
      },
    });

    this.logger.log(`Recordatorio creado: cobroId=${cobroId}, tipo=${tipo}`);
  }

  async cancelarRecordatoriosPendientes(cobroId: number): Promise<void> {
    const resultado = await this.prisma.recordatorio.updateMany({
      where: {
        cobroId,
        resultado: 'SIMULADO',
      },
      data: {
        resultado: 'ENVIADO', // Marcamos como enviado para no reenviar
        detalle: 'Cancelado por pago registrado',
      },
    });

    this.logger.log(`Recordatorios cancelados para cobro ${cobroId}: ${resultado.count}`);
  }

  async enviarRecordatoriosPendientes(): Promise<number> {
    const pendientes = await this.prisma.recordatorio.findMany({
      where: { resultado: 'SIMULADO' },
      take: 50,
    });

    let enviados = 0;
    for (const r of pendientes) {
      try {
        if (this.aws.habilitado) {
          // Demo con AWS Emulator: SES envía el correo y S3 guarda una copia.
          const envio = await this.aws.enviarRecordatorio(r);
          await this.prisma.recordatorio.update({
            where: { id: r.id },
            data: {
              resultado: 'ENVIADO',
              detalle: `Enviado por SES (${envio.messageId}); copia en s3://${envio.bucket}/${envio.clave}`,
            },
          });
        } else {
          // Simulación de envío (en producción: integración con proveedor de correo)
          this.logger.log(`[SIMULADO] Enviando recordatorio ${r.tipo} para cobro ${r.cobroId}`);

          await this.prisma.recordatorio.update({
            where: { id: r.id },
            data: { resultado: 'ENVIADO', detalle: 'Enviado (simulado)' },
          });
        }
        enviados++;
      } catch (error) {
        await this.prisma.recordatorio.update({
          where: { id: r.id },
          data: { resultado: 'FALLIDO', detalle: String(error) },
        });
        this.logger.error(`Fallo enviando recordatorio ${r.id}:`, error);
      }
    }

    return enviados;
  }

  /**
   * Guarda el comprobante del pago en S3 cuando la demo está activa.
   * Es best-effort: un fallo del emulador no debe tumbar el evento.
   */
  async registrarComprobantePago(datos: PagoRegistradoDatos): Promise<void> {
    if (!this.aws.habilitado) {
      return;
    }

    try {
      await this.aws.subirComprobantePago(datos);
    } catch (error) {
      this.logger.warn(
        `No se pudo registrar el comprobante del pago ${datos.pagoId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Envía el correo de recuperación de contraseña (SES + copia S3 si la demo
   * está activa; simulado si no). Es best-effort: un fallo del emulador no
   * debe tumbar el consumidor del evento.
   */
  async registrarCorreoRecuperacion(datos: CorreoRecuperarContrasenaDatos): Promise<void> {
    try {
      await this.aws.enviarCorreoRecuperacion(datos);
    } catch (error) {
      this.logger.warn(
        `No se pudo enviar el correo de recuperación para ${datos.correo}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async obtenerRecordatorios(cobroId?: number) {
    return this.prisma.recordatorio.findMany({
      where: cobroId ? { cobroId } : {},
      orderBy: { fechaEnvio: 'desc' },
    });
  }
}