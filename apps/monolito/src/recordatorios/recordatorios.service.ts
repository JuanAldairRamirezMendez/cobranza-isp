/* Copyright NetAndes Telecom 2026 — Recordatorios Service */

import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';
import { NOTIFICADOR, type Notificador, type ResultadoEnvio } from './notificador.js';
import type { Cobro, Cliente } from '../generated/prisma/client.js';
import type { ResultadoRecordatorio, TipoRecordatorio } from '../generated/prisma/client.js';

export type ResultadoGeneracion = {
  enviados: number;
  duplicados: number;
  fallidos: number;
};

type CobroConCliente = Cobro & { contrato: { cliente: Pick<Cliente, 'correo' | 'nombres'> } };

const DIAS_PREVIOS = 3;

@Injectable()
export class RecordatoriosService {
  private readonly registro = new Logger('RecordatoriosService');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(NOTIFICADOR) private readonly notificador: Notificador,
  ) {}

  /** Tarea programada diaria (zona horaria de Lima). No se dispara durante las pruebas. */
  @Cron(CronExpression.EVERY_DAY_AT_1AM, { name: 'recordatorios-diarios', timeZone: 'America/Lima' })
  async ejecutarDiario(): Promise<void> {
    try {
      const res = await this.generarParaFecha(new Date());
      this.registro.log(`Recordatorios diarios: ${res.enviados} enviados, ${res.duplicados} duplicados, ${res.fallidos} fallidos`);
    } catch (error) {
      this.registro.error(`Error generando recordatorios diarios: ${error instanceof Error ? error.message : 'desconocido'}`);
    }
  }

  /**
   * Genera recordatorios para los cobros que vencen hoy (DIA_VENCIMIENTO) o en 3 días (PREVIO_3_DIAS).
   * Idempotente: la restricción única (cobroId, tipo) evita duplicados.
   */
  async generarParaFecha(fecha: Date = new Date()): Promise<ResultadoGeneracion> {
    const diaActual = this.claveDia(fecha);
    const diaPrevio = this.claveDia(new Date(fecha.getTime() + DIAS_PREVIOS * 24 * 60 * 60 * 1000));

    const cobros = await this.prisma.cobro.findMany({
      where: { estado: { in: ['PENDIENTE', 'PARCIAL'] } },
      include: { contrato: { include: { cliente: { select: { correo: true, nombres: true } } } } },
    });

    const resultado: ResultadoGeneracion = { enviados: 0, duplicados: 0, fallidos: 0 };

    for (const cobro of cobros) {
      const diaVencimiento = this.claveDia(cobro.fechaVencimiento);
      let tipo: TipoRecordatorio | null = null;
      if (diaVencimiento === diaActual) {
        tipo = 'DIA_VENCIMIENTO';
      } else if (diaVencimiento === diaPrevio) {
        tipo = 'PREVIO_3_DIAS';
      }
      if (!tipo) {
        continue;
      }
      await this.procesar(cobro as CobroConCliente, tipo, resultado);
    }

    return resultado;
  }

  private async procesar(cobro: CobroConCliente, tipo: TipoRecordatorio, resultado: ResultadoGeneracion): Promise<void> {
    const yaExiste = await this.prisma.recordatorio.findUnique({
      where: { cobroId_tipo: { cobroId: cobro.id, tipo } },
    });
    if (yaExiste) {
      resultado.duplicados++;
      return;
    }

    try {
      const envio: ResultadoEnvio = await this.notificador.enviar(
        cobro.contrato.cliente.correo,
        `Recordatorio de cobro ${cobro.periodo} (${tipo})`,
        `Estimado ${cobro.contrato.cliente.nombres}, su cuota del periodo ${cobro.periodo} vence el ${cobro.fechaVencimiento.toISOString().slice(0, 10)}.`,
      );
      await this.prisma.recordatorio.create({
        data: {
          cobroId: cobro.id,
          tipo,
          canal: 'CORREO',
          resultado: envio as ResultadoRecordatorio,
        },
      });
      if (envio === 'FALLIDO') {
        resultado.fallidos++;
      } else {
        resultado.enviados++;
      }
    } catch {
      // Si dos procesos crean a la vez, la restricción única rechaza el segundo: se cuenta como duplicado.
      resultado.duplicados++;
    }
  }

  async listar(): Promise<Array<{ id: number; cobroId: number; tipo: TipoRecordatorio; resultado: ResultadoRecordatorio }>> {
    return this.prisma.recordatorio.findMany({
      orderBy: { fechaEnvio: 'desc' },
      select: { id: true, cobroId: true, tipo: true, resultado: true },
    });
  }

  private claveDia(fecha: Date): string {
    return fecha.toISOString().slice(0, 10);
  }
}