/* Copyright NetAndes Telecom 2026 — Recordatorios y Config Controller (cobranza-service) */

import { Body, Controller, Get, HttpCode, Post, Put, Req } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { ConfigService, type ConfigRecordatorioDto } from '../config/config.service.js';
import { RecordatoriosService } from './recordatorios.service.js';

type PeticionInterna = Request & { correlationId?: string };

@Controller('recordatorios')
export class RecordatoriosController {
  constructor(
    private readonly servicio: RecordatoriosService,
    private readonly configService: ConfigService,
  ) {}

  @Roles('ADMIN', 'COBRANZA')
  @Post('generar')
  async generar(@Body() cuerpo: { fecha?: string }) {
    const fecha = cuerpo?.fecha ? new Date(cuerpo.fecha) : new Date();
    return this.servicio.generarParaFecha(fecha);
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get('config')
  async obtenerConfiguracion() {
    return this.configService.obtenerConfigRecordatorio();
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put('config')
  @HttpCode(200)
  async actualizarConfiguracion(
    @Body() cuerpo: Partial<ConfigRecordatorioDto>,
    @Req() _req: PeticionInterna,
  ) {
    return this.configService.actualizarConfiguracion(cuerpo);
  }
}