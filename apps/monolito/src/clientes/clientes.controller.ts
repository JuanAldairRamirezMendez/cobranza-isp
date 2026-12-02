/* Copyright NetAndes Telecom 2026 — Clientes (proxy temporal a clientes-service) */

import { Body, Controller, Get, Headers, Param, Post, Put, Query } from '@nestjs/common';
import { ClientesModuleService } from './clientes.service.js';

@Controller('clientes')
export class ClienteController {
  constructor(private readonly servicio: ClientesModuleService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.listar(Number(page ?? '0'), Number(itemsPorPagina ?? '20'), autorizacion);
  }

  @Post()
  async crear(@Body() datos: Parameters<ClientesModuleService['crear']>[0], @Headers('authorization') autorizacion?: string) {
    return this.servicio.crear(datos, autorizacion);
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string, @Headers('authorization') autorizacion?: string) {
    return this.servicio.uno(Number(idRuta), autorizacion);
  }

  @Put(':id')
  async actualizar(
    @Param('id') idRuta: string,
    @Body() datos: Parameters<ClientesModuleService['actualizar']>[1],
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.actualizar(Number(idRuta), datos, autorizacion);
  }

  @Put(':id/inactivar')
  async inactivar(@Param('id') idRuta: string, @Headers('authorization') autorizacion?: string) {
    return this.servicio.inactivar(Number(idRuta), autorizacion);
  }
}
