/* Copyright NetAndes Telecom 2026 — Cobranza Gateway Controller */

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Headers,
} from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { Roles } from '../auth/roles.decorator.js';

const BASE = 'COBRANZA_SERVICE_URL';

@Controller('cobros')
export class CobrosGatewayController {
  constructor(private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN')
  @Post('generar')
  @HttpCode(200)
  async generar(@Body() datos: { periodo: string }, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/cobros/generar', {
      method: 'POST',
      body: datos,
      autorizacion,
    });
  }

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('estado') estado?: string,
    @Query('periodo') periodo?: string,
    @Query('clienteId') clienteId?: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    if (estado) q.set('estado', estado);
    if (periodo) q.set('periodo', periodo);
    if (clienteId) q.set('clienteId', clienteId);
    return this.proxy.solicitar(BASE, `/cobros?${q}`, { autorizacion });
  }

  @Get('resumen')
  async resumen(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/cobros/resumen', { autorizacion });
  }

  @Get(':id')
  async uno(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/cobros/${id}`, { autorizacion });
  }
}

@Controller('pagos')
export class PagosGatewayController {
  constructor(private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  @HttpCode(201)
  async registrar(@Body() datos: unknown, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/pagos', {
      method: 'POST',
      body: datos,
      autorizacion,
    });
  }

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('cobroId') cobroId?: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    if (cobroId) q.set('cobroId', cobroId);
    return this.proxy.solicitar(BASE, `/pagos?${q}`, { autorizacion });
  }

  @Get('resumen')
  async resumen(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/pagos/resumen', { autorizacion });
  }

  @Get(':id')
  async uno(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/pagos/${id}`, { autorizacion });
  }
}

@Controller('recordatorios')
export class RecordatoriosGatewayController {
  constructor(private readonly proxy: ProxyHttpService) {}

  @Get()
  async listar(
    @Query('cobroId') cobroId?: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    const q = new URLSearchParams();
    if (cobroId) q.set('cobroId', cobroId);
    return this.proxy.solicitar(BASE, `/recordatorios?${q}`, { autorizacion });
  }

  @Roles('ADMIN')
  @Post('enviar-pendientes')
  @HttpCode(200)
  async enviarPendientes(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/recordatorios/enviar-pendientes', {
      method: 'POST',
      autorizacion,
    });
  }

  @Get(':id')
  async uno(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/recordatorios/${id}`, { autorizacion });
  }
}