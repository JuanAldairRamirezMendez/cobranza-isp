/* Copyright NetAndes Telecom 2026 — Auditoría Gateway Controller */

import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { AuditoriaService } from './auditoria.service.js';

@Controller('auditoria')
export class AuditoriaGatewayController {
  constructor(private readonly servicio: AuditoriaService) {}

  @Roles('ADMIN', 'AUDITOR')
  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('usuario') usuario?: string,
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
  ) {
    return this.servicio.listar(
      Number(page ?? '0'),
      Number(itemsPorPagina ?? '20'),
      { usuario, fechaInicio, fechaFin },
    );
  }
}
