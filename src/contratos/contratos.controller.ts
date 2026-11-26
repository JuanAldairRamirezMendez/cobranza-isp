/* Copyright NetAndes Telecom 2026 — Contratos (monolito modular) */

import { Controller, Get, Post, Put, Query, Body, Param } from '@nestjs/common';
import { type EnumEstadoContrato, ContratosService } from './contratos.service.js';

@Controller('contratos')
export class ContratosController {
  constructor(private readonly servicio: ContratosService) {}

  @Get()
  async listar(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string, @Query('estado') estado?: EnumEstadoContrato) {
    const p = Number(page ?? '0');
    const ip = Number(itemsPorPagina ?? '20');
    return this.servicio.listar(p, ip, { estado });
  }

  @Post()
  async crear(@Body() datos: any): Promise<any> {
    return await this.servicio.crear(datos);
  }

  @Get(':id')
  async uno(@Param('id') idRuta: string) {
    return this.servicio.uno(Number(idRuta));
  }

  @Put(':id/cambiar-estado/:nuevoEstado')
  async cambiarEstado(@Param('id') idRuta: string, @Param('nuevoEstado') nuevoEstado: any) {
    return await this.servicio.cambiarEstado(Number(idRuta), nuevoEstado as EnumEstadoContrato);
  }

  @Put(':id/suspender')
  async suspender(@Param('id') idRuta: string) {
    return this.servicio.suspender(Number(idRuta));
  }

  @Get('resumen')
  async resumen() {
    return this.servicio.contarPorEstado();
  }
}
