/* Copyright NetAndes Telecom 2026 — Contratos Controller */

import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator.js';
import {
  ContratosService,
  EnumEstadoContrato,
  type ContratoCreateInput,
} from './contratos.service.js';

@Controller('contratos')
export class ContratosController {
  constructor(private readonly servicio: ContratosService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('estado') estado?: string,
  ) {
    return this.servicio.listar(Number(page ?? '0'), Number(itemsPorPagina ?? '20'), {
      estado: estado as EnumEstadoContrato | undefined,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  async crear(@Body() datos: ContratoCreateInput) {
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
  @Put(':id/cambiar-estado/:nuevoEstado')
  async cambiarEstado(@Param('id') idRuta: string, @Param('nuevoEstado') nuevoEstado: string) {
    return this.servicio.cambiarEstado(Number(idRuta), nuevoEstado as EnumEstadoContrato);
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/suspender')
  async suspender(@Param('id') idRuta: string) {
    return this.servicio.suspender(Number(idRuta));
  }
}
