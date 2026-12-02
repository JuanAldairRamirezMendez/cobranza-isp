/* Copyright NetAndes Telecom 2026 — Recordatorios Controller (cobranza-service) */

import { Body, Controller, Post } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { RecordatoriosService } from './recordatorios.service.js';

@Controller('recordatorios')
export class RecordatoriosController {
  constructor(private readonly servicio: RecordatoriosService) {}

  @Roles('ADMIN', 'COBRANZA')
  @Post('generar')
  async generar(@Body() cuerpo: { fecha?: string }) {
    const fecha = cuerpo?.fecha ? new Date(cuerpo.fecha) : new Date();
    return this.servicio.generarParaFecha(fecha);
  }
}
