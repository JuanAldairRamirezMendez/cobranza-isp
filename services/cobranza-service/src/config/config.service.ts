/* Copyright NetAndes Telecom 2026 — Config Service (cobranza-service) */

import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const LONGITUD_MINIMA_SECRETO = 32;

export type ConfigRecordatorioDto = {
  diasVencimientoAnticipado: number;
  diasMinimosParaRecordatorio: number;
  habilitado: boolean;
};

@Injectable()
export class ConfigService implements OnModuleInit {
  private readonly config: Record<string, string> = {};

  constructor(private readonly prisma: PrismaService) {
    const secreto = process.env.JWT_SECRET;
    if (!secreto || secreto.length < LONGITUD_MINIMA_SECRETO) {
      throw new Error(
        `JWT_SECRET es obligatorio y debe tener al menos ${LONGITUD_MINIMA_SECRETO} caracteres. ` +
          'Configure la variable de entorno (genere uno con: openssl rand -base64 32).',
      );
    }
    this.config['JWT_SECRET'] = secreto;
    this.config['JWT_EXPIRES_IN'] = process.env.JWT_EXPIRES_IN || '1h';
    this.config['CLIENTES_SERVICE_URL'] = process.env.CLIENTES_SERVICE_URL || 'http://127.0.0.1:3001';
    this.config['INTERNO_TOKEN'] = process.env.INTERNO_TOKEN || '';
  }

  async onModuleInit(): Promise<void> {
    await this.cargarConfiguracion();
  }

  private async cargarConfiguracion(): Promise<void> {
    try {
      const row = await this.prisma.configRecordatorio.findUnique({ where: { id: 'global' } });
      if (row) {
        this.config['DIAS_VENCIMIENTO_ANTICIPADO'] = row.diasVencimientoAnticipado.toString();
        this.config['DIAS_MINIMOS_PARA_RECORDATORIO'] = row.diasMinimosParaRecordatorio.toString();
        this.config['HABILITADO'] = row.habilitado.toString();
      } else {
        await this.prisma.configRecordatorio.create({
          data: {
            id: 'global',
            diasVencimientoAnticipado: 3,
            diasMinimosParaRecordatorio: 7,
            habilitado: true,
          },
        });
        this.config['DIAS_VENCIMIENTO_ANTICIPADO'] = '3';
        this.config['DIAS_MINIMOS_PARA_RECORDATORIO'] = '7';
        this.config['HABILITADO'] = 'true';
      }
    } catch {
      // Si la base no está lista al inicio, los defaults quedan disponibles
      this.config['DIAS_VENCIMIENTO_ANTICIPADO'] = '3';
      this.config['DIAS_MINIMOS_PARA_RECORDATORIO'] = '7';
      this.config['HABILITADO'] = 'true';
    }
  }

  obtener(key: string): string {
    return this.config[key] || '';
  }

  async obtenerConfigRecordatorio(): Promise<ConfigRecordatorioDto> {
    const row = await this.prisma.configRecordatorio.findUnique({ where: { id: 'global' } });
    if (row) {
      return {
        diasVencimientoAnticipado: row.diasVencimientoAnticipado,
        diasMinimosParaRecordatorio: row.diasMinimosParaRecordatorio,
        habilitado: row.habilitado,
      };
    }
    return {
      diasVencimientoAnticipado: 3,
      diasMinimosParaRecordatorio: 7,
      habilitado: true,
    };
  }

  async actualizarConfiguracion(datos: Partial<ConfigRecordatorioDto>): Promise<ConfigRecordatorioDto> {
    const row = await this.prisma.configRecordatorio.upsert({
      where: { id: 'global' },
      update: {
        ...(datos.diasVencimientoAnticipado !== undefined && {
          diasVencimientoAnticipado: datos.diasVencimientoAnticipado,
        }),
        ...(datos.diasMinimosParaRecordatorio !== undefined && {
          diasMinimosParaRecordatorio: datos.diasMinimosParaRecordatorio,
        }),
        ...(datos.habilitado !== undefined && { habilitado: datos.habilitado }),
      },
      create: {
        id: 'global',
        diasVencimientoAnticipado: datos.diasVencimientoAnticipado ?? 3,
        diasMinimosParaRecordatorio: datos.diasMinimosParaRecordatorio ?? 7,
        habilitado: datos.habilitado ?? true,
      },
    });

    this.config['DIAS_VENCIMIENTO_ANTICIPADO'] = row.diasVencimientoAnticipado.toString();
    this.config['DIAS_MINIMOS_PARA_RECORDATORIO'] = row.diasMinimosParaRecordatorio.toString();
    this.config['HABILITADO'] = row.habilitado.toString();

    return {
      diasVencimientoAnticipado: row.diasVencimientoAnticipado,
      diasMinimosParaRecordatorio: row.diasMinimosParaRecordatorio,
      habilitado: row.habilitado,
    };
  }
}