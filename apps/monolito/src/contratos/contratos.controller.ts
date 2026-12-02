/* Copyright NetAndes Telecom 2026 — Contratos (proxy temporal a clientes-service) */

import { Body, Controller, Get, Headers, Param, Post, Put, Query } from '@nestjs/common';
import { type EnumEstadoContrato, ContratosService } from './contratos.service.js';

@Controller('contratos')
export class ContratosController {
  constructor(private readonly servicio: ContratosService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('estado') estado?: EnumEstadoContrato,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.listar(
      Number(page ?? '0'),
      Number(itemsPorPagina ?? '20'),
      { estado },
      autorizacion,
    );
  }

  @Post()
  async crear(@Body() datos: Parameters<ContratosService['crear']>[0], @Headers('authorization') autorizacion?: string) {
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

  @Put(':id/cambiar-estado/:nuevoEstado')
  async cambiarEstado(
    @Param('id') idRuta: string,
    @Param('nuevoEstado') nuevoEstado: EnumEstadoContrato,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.cambiarEstado(Number(idRuta), nuevoEstado, autorizacion);
  }

  @Put(':id/suspender')
  async suspender(@Param('id') idRuta: string, @Headers('authorization') autorizacion?: string) {
    return this.servicio.suspender(Number(idRuta), autorizacion);
  }
}
