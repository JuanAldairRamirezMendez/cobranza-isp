/* Copyright NetAndes Telecom 2026 — Cobros (proxy temporal a cobranza-service) */

import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { CobrosService } from './cobros.service.js';

@Controller('cobros')
export class CobrosController {
  constructor(private readonly servicio: CobrosService) {}

  @Roles('ADMIN')
  @Post('generar')
  async generar(@Body() datos: { periodo: string }, @Headers('authorization') autorizacion?: string) {
    return this.servicio.generarMensual(datos, autorizacion);
  }

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('estado') estado?: string,
    @Query('periodo') periodo?: string,
    @Query('clienteId') clienteId?: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.listar(
      Number(page ?? '0'),
      Number(itemsPorPagina ?? '20'),
      { estado, periodo, clienteId: clienteId ? Number(clienteId) : undefined },
      autorizacion,
    );
  }

  @Get('resumen')
  async resumen(@Headers('authorization') autorizacion?: string) {
    return this.servicio.contarPorEstado(autorizacion);
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string, @Headers('authorization') autorizacion?: string) {
    return this.servicio.uno(Number(idRuta), autorizacion);
  }
}
