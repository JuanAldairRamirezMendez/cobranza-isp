/* Copyright NetAndes Telecom 2026 — Clientes Controller */

import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import { ClientesService, type ClienteConPlan } from './clientes.service.js';

@Controller('clientes')
export class ClientesController {
  constructor(private readonly servicio: ClientesService) {}

  @Get()
  async listar(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string) {
    return this.servicio.listar(Number(page ?? '0'), Number(itemsPorPagina ?? '20'));
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  async crear(@Body() datos: Parameters<ClientesService['crear']>[0]): Promise<ClienteConPlan> {
    return this.servicio.crear(datos);
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string) {
    return this.servicio.uno(Number(idRuta));
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id')
  async actualizar(
    @Param('id') idRuta: string,
    @Body() datos: Parameters<ClientesService['actualizar']>[1],
  ): Promise<ClienteConPlan> {
    return this.servicio.actualizar(Number(idRuta), datos);
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/inactivar')
  async inactivar(@Param('id') idRuta: string) {
    return this.servicio.inactivar(Number(idRuta));
  }
}
