/* Copyright NetAndes Telecom 2026 — Clientes */

import { Controller, Get, Post, Put, Query, Body, Param } from '@nestjs/common';
import { ClientesModuleService } from './clientes.service.js';

@Controller('clientes')
export class ClienteController {
  constructor(private readonly servicio: ClientesModuleService) {}

  @Get()
  async listar(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string): Promise<any> {
    const p = Number(page ?? '0');
    const ip = Number(itemsPorPagina ?? '20');
    return this.servicio.listar(p, ip);
  }

  @Post()
  async crear(@Body() datos: any): Promise<any> {
    return await this.servicio.crear(datos);
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string) {
    return this.servicio.uno(Number(idRuta));
  }

  @Put(':id')
  async actualizar(@Param('id') idRuta: string, @Body() datos: any): Promise<any> {
    return await this.servicio.actualizar(Number(idRuta), datos);
  }

  @Put(':id/inactivar')
  async inactivar(@Param('id') idRuta: string) {
    return this.servicio.inactivar(Number(idRuta));
  }
}
