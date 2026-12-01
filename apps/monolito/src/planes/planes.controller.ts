/* Copyright NetAndes Telecom 2026 — Planes */

import { Controller, Get, Post, Put, Query, Body, Param } from '@nestjs/common';
import { PlanesService, type PlanConContratos, type PlanCreateInput, type PlanUpdateInput } from './planes.service.js';

@Controller('planes')
export class PlanesController {
  constructor(private readonly servicio: PlanesService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
  ) {
    const p = Number(page ?? '0');
    const ip = Number(itemsPorPagina ?? '20');
    return this.servicio.listar(p, ip);
  }

  @Post()
  async crear(@Body() datos: PlanCreateInput): Promise<PlanConContratos> {
    return await this.servicio.crear(datos);
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string) {
    return this.servicio.uno(Number(idRuta));
  }

  @Put(':id/cambiar-precio/:nuevoPrecio')
  async cambiarPrecio(@Param('id') idRuta: string, @Param('nuevoPrecio') nuevoPrecio: any) {
    return await this.servicio.actualizar(Number(idRuta), { precioMensual: nuevoPrecio });
  }

  @Put(':id')
  async actualizar(@Param('id') idRuta: string, @Body() datos: PlanUpdateInput): Promise<PlanConContratos> {
    return await this.servicio.actualizar(Number(idRuta), datos);
  }

  @Put(':id/inactivar')
  async inactivar(@Param('id') idRuta: string) {
    return await this.servicio.inactivar(Number(idRuta));
  }

  @Get('resumen')
  async resumen() {
    return this.servicio.contarPorEstado();
  }
}
