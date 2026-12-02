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
  Inject,
} from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { Roles } from '../auth/roles.decorator.js';

const BASE = 'COBRANZA_SERVICE_URL';

@Controller('cobros')
export class CobrosGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN')
  @Post('generar')
  @HttpCode(200)
  async generar(
    @Body() cuerpo: { periodo: string },
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, '/cobros/generar', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
    });
  }

  @Get()
  async listar(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string, @Headers('authorization') autorizacion?: string) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/cobros${queryStr}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get('resumen')
  async resumen(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/cobros/resumen', { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get(':id')
  async obtener(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/cobros/${id}`, { autorizacion });
  }
}

@Controller('pagos')
export class PagosGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  @HttpCode(201)
  async crear(
    @Body() cuerpo: { cobroId: number; monto: number; medioPago: string; referencia?: string },
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, '/pagos', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get()
  async listar(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string, @Headers('authorization') autorizacion?: string) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/pagos${queryStr}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get(':id')
  async obtener(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/pagos/${id}`, { autorizacion });
  }
}

@Controller('recordatorios')
export class RecordatoriosGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN', 'COBRANZA')
  @Get()
  async listar(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string, @Headers('authorization') autorizacion?: string) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/recordatorios${queryStr}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get(':id')
  async obtener(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/recordatorios/${id}`, { autorizacion });
  }
}
