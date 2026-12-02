/* Copyright NetAndes Telecom 2026 — Planes (proxy temporal a clientes-service) */

import { Body, Controller, Get, Headers, Param, Post, Put, Query } from '@nestjs/common';
import { PlanesService, type PlanConContratos, type PlanCreateInput, type PlanUpdateInput } from './planes.service.js';

@Controller('planes')
export class PlanesController {
  constructor(private readonly servicio: PlanesService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.listar(Number(page ?? '0'), Number(itemsPorPagina ?? '20'), autorizacion);
  }

  @Post()
  async crear(
    @Body() datos: PlanCreateInput,
    @Headers('authorization') autorizacion?: string,
  ): Promise<PlanConContratos> {
    return this.servicio.crear(datos, autorizacion);
  }

  @Get('resumen')
  async resumen(@Headers('authorization') autorizacion?: string) {
    return this.servicio.contarPorEstado(autorizacion);
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string, @Headers('authorization') autorizacion?: string) {
    return this.servicio.uno(Number(idRuta), autorizacion);
  }

  @Put(':id/cambiar-precio/:nuevoPrecio')
  async cambiarPrecio(
    @Param('id') idRuta: string,
    @Param('nuevoPrecio') nuevoPrecio: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.actualizar(Number(idRuta), { precioMensual: nuevoPrecio }, autorizacion);
  }

  @Put(':id')
  async actualizar(
    @Param('id') idRuta: string,
    @Body() datos: PlanUpdateInput,
    @Headers('authorization') autorizacion?: string,
  ): Promise<PlanConContratos> {
    return this.servicio.actualizar(Number(idRuta), datos, autorizacion);
  }

  @Put(':id/inactivar')
  async inactivar(@Param('id') idRuta: string, @Headers('authorization') autorizacion?: string) {
    return this.servicio.inactivar(Number(idRuta), autorizacion);
  }
}
