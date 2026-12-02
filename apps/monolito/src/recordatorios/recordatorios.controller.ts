/* Copyright NetAndes Telecom 2026 — Recordatorios (proxy temporal) */

import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { RecordatoriosService } from './recordatorios.service.js';

@Controller('recordatorios')
export class RecordatoriosController {
  constructor(private readonly servicio: RecordatoriosService) {}

  @Roles('ADMIN', 'COBRANZA')
  @Post('generar')
  async generar(
    @Body() cuerpo: { fecha?: string },
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.generar(cuerpo?.fecha, autorizacion);
  }

  @Get()
  async listar() {
    return this.servicio.listar();
  }
}
