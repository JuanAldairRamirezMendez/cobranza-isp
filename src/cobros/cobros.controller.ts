/* Copyright NetAndes Telecom 2026 — Cobros */

import { Controller, Get, Post, Query, Body, Param } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { CobrosService, type CobroConContrato, type GenerarCobrosInput } from './cobros.service.js';

@Controller('cobros')
export class CobrosController {
  constructor(private readonly servicio: CobrosService) {}

  @Roles('ADMIN')
  @Post('generar')
  async generar(@Body() datos: GenerarCobrosInput) {
    return this.servicio.generarMensual(datos);
  }

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('estado') estado?: string,
    @Query('periodo') periodo?: string,
    @Query('clienteId') clienteId?: string,
  ) {
    const p = Number(page ?? '0');
    const ip = Number(itemsPorPagina ?? '20');
    return this.servicio.listar(p, ip, { estado, periodo, clienteId: clienteId ? Number(clienteId) : undefined });
  }

  @Get('resumen')
  async resumen() {
    return this.servicio.contarPorEstado();
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string) {
    return this.servicio.uno(Number(idRuta));
  }
}