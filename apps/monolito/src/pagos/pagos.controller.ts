/* Copyright NetAndes Telecom 2026 — Pagos (proxy temporal a cobranza-service) */

import { Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { PagosService, type RegistrarPagoInput } from './pagos.service.js';

@Controller('pagos')
export class PagosController {
  constructor(private readonly servicio: PagosService) {}

  @Post()
  async registrar(@Body() datos: RegistrarPagoInput, @Headers('authorization') autorizacion?: string) {
    return this.servicio.registrar(datos, autorizacion);
  }

  @Get('cobro/:cobroId')
  async listarPorCobro(@Param('cobroId') cobroId: string, @Headers('authorization') autorizacion?: string) {
    return this.servicio.listarPorCobro(Number(cobroId), autorizacion);
  }
}
