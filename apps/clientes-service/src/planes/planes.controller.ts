/* Copyright NetAndes Telecom 2026 — Planes Controller */

import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import {
  PlanesService,
  type PlanConContratos,
  type PlanCreateInput,
  type PlanUpdateInput,
} from './planes.service.js';

@Controller('planes')
export class PlanesController {
  constructor(private readonly servicio: PlanesService) {}

  @Get()
  async listar(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string) {
    return this.servicio.listar(Number(page ?? '0'), Number(itemsPorPagina ?? '20'));
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  async crear(@Body() datos: PlanCreateInput): Promise<PlanConContratos> {
    return this.servicio.crear(datos);
  }

  @Get('resumen')
  async resumen() {
    return this.servicio.contarPorEstado();
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string) {
    return this.servicio.uno(Number(idRuta));
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/cambiar-precio/:nuevoPrecio')
  async cambiarPrecio(@Param('id') idRuta: string, @Param('nuevoPrecio') nuevoPrecio: string) {
    return this.servicio.actualizar(Number(idRuta), { precioMensual: nuevoPrecio });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id')
  async actualizar(@Param('id') idRuta: string, @Body() datos: PlanUpdateInput): Promise<PlanConContratos> {
    return this.servicio.actualizar(Number(idRuta), datos);
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/inactivar')
  async inactivar(@Param('id') idRuta: string) {
    return this.servicio.inactivar(Number(idRuta));
  }
}
