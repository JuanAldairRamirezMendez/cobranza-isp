/* Copyright NetAndes Telecom 2026 — Recordatorios y tareas programadas */

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '../config/config.service.js';
import { EventosService } from '../eventos/eventos.service.js';

export type ResultadoGeneracion = {
  requeridos: number;
  vencidos: number;
};

const UN_DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Tareas programadas de cobranza. Las notificaciones viven en
 * notificaciones-service: esta tarea solo detecta casos y emite los eventos
 * `RecordatorioRequerido` / `CobroVencido`. La deduplicación final la hace el
 * consumidor (restricción única por cobro y tipo).
 *
 * La configuración de umbrales (días previos / mínimo) y el enable/disable
 * se lee de ConfigRecordatorio (singleton). Si no hay registro, se usa valores por defecto.
 */
@Injectable()
export class RecordatoriosService {
  private readonly registro = new Logger(RecordatoriosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly eventos: EventosService,
  ) {}

  private obtenerConfig() {
    const diasVenc = parseInt(this.configService.obtener('DIAS_VENCIMIENTO_ANTICIPADO'), 10);
    const diasMin = parseInt(this.configService.obtener('DIAS_MINIMOS_PARA_RECORDATORIO'), 10);
    const habStr = this.configService.obtener('HABILITADO');
    const habilitado = habStr === '' ? true : habStr.toLowerCase() === 'true';

    return {
      diasVencimientoAnticipado: isNaN(diasVenc) ? 3 : diasVenc,
      diasMinimosParaRecordatorio: isNaN(diasMin) ? 7 : diasMin,
      habilitado,
    };
  }

  /** Tarea diaria a la 1am de Lima. No se dispara durante las pruebas. */
  @Cron(CronExpression.EVERY_DAY_AT_1AM, { name: 'cobranza-diaria', timeZone: 'America/Lima' })
  async ejecutarDiario(): Promise<void> {
    try {
      const res = await this.generarParaFecha(new Date());
      this.registro.log(
        `Tarea diaria: ${res.requeridos} recordatorios requeridos, ${res.vencidos} cobros marcados vencidos`,
      );
    } catch (error) {
      this.registro.error(
        `Error en la tarea diaria de cobranza: ${error instanceof Error ? error.message : 'desconocido'}`,
      );
    }
  }

  /** Emite recordatorios para los cobros que vencen hoy o en diasVencimientoAnticipado días. */
  async generarParaFecha(fecha: Date = new Date()): Promise<ResultadoGeneracion> {
    const cfg = this.obtenerConfig();
    if (!cfg.habilitado) {
      this.registro.log('Recordatorios deshabilitados en la configuración global');
      return { requeridos: 0, vencidos: 0 };
    }

    const diaActual = this.claveDia(fecha);
    const diaPrevio = this.claveDia(new Date(fecha.getTime() + cfg.diasVencimientoAnticipado * UN_DIA_MS));

    const cobros = await this.prisma.cobro.findMany({
      where: { estado: { in: ['PENDIENTE', 'PARCIAL'] } },
    });

    let requeridos = 0;
    for (const cobro of cobros) {
      const diaVencimiento = this.claveDia(cobro.fechaVencimiento);
      let tipo: 'PREVIO_3_DIAS' | 'DIA_VENCIMIENTO' | null = null;
      if (diaVencimiento === diaActual) {
        tipo = 'DIA_VENCIMIENTO';
      } else if (diaVencimiento === diaPrevio) {
        tipo = 'PREVIO_3_DIAS';
      }
      if (!tipo) {
        continue;
      }

      await this.eventos.emitirRecordatorioRequerido(
        {
          cobroId: cobro.id,
          tipo,
          fechaVencimiento: cobro.fechaVencimiento.toISOString(),
        },
        `recordatorio-${cobro.id}-${tipo}`,
      );
      requeridos++;
    }

    const vencidos = await this.marcarVencidos(fecha);
    return { requeridos, vencidos };
  }

  private async marcarVencidos(fecha: Date): Promise<number> {
    const inicioDelDia = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
    const porVencer = await this.prisma.cobro.findMany({
      where: {
        estado: { in: ['PENDIENTE', 'PARCIAL'] },
        fechaVencimiento: { lt: inicioDelDia },
      },
    });

    let marcados = 0;
    for (const cobro of porVencer) {
      await this.prisma.cobro.update({ where: { id: cobro.id }, data: { estado: 'VENCIDO' } });
      const diasVencido = Math.max(
        1,
        Math.floor((inicioDelDia.getTime() - cobro.fechaVencimiento.getTime()) / UN_DIA_MS),
      );
      await this.eventos.emitirCobroVencido(
        { cobroId: cobro.id, contratoId: cobro.contratoId, diasVencido },
        `cobro-vencido-${cobro.id}`,
      );
      marcados++;
    }
    return marcados;
  }

  private claveDia(fecha: Date): string {
    return fecha.toISOString().slice(0, 10);
  }
}