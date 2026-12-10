/* Copyright NetAndes Telecom 2026 — Pagos Controller (cobranza-service) */

import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { PagosService, type RegistrarPagoInput } from './pagos.service.js';

@Controller('pagos')
export class PagosController {
  constructor(private readonly servicio: PagosService) {}

  @Post()
  async registrar(@Body() datos: RegistrarPagoInput) {
    return this.servicio.registrar(datos);
  }

  @Get('cobro/:cobroId')
  async listarPorCobro(@Param('cobroId') cobroId: string) {
    return this.servicio.listarPorCobro(Number(cobroId));
  }
}
