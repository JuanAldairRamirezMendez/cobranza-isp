/* Copyright NetAndes Telecom 2026 — Clientes y Planes Gateway Controller */

import {
  Body,
  Controller,
  Delete,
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
import { Public } from '../auth/public.decorator.js';

const BASE = 'CLIENTES_SERVICE_URL';

@Controller('planes')
export class PlanesGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Get()
  async listar(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string, @Headers('authorization') autorizacion?: string) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/planes${queryStr}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  async crear(@Body() datos: unknown, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/planes', { method: 'POST', body: datos, autorizacion });
  }

  @Get('resumen')
  async resumen(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/planes/resumen', { autorizacion });
  }

  @Get(':id')
  async uno(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/planes/${id}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/cambiar-precio/:nuevoPrecio')
  async cambiarPrecio(
    @Param('id') id: string,
    @Param('nuevoPrecio') nuevoPrecio: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, `/planes/${id}/cambiar-precio/${nuevoPrecio}`, {
      method: 'PUT',
      autorizacion,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id')
  async actualizar(
    @Param('id') id: string,
    @Body() datos: unknown,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, `/planes/${id}`, {
      method: 'PUT',
      body: datos,
      autorizacion,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/inactivar')
  async inactivar(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/planes/${id}/inactivar`, {
      method: 'PUT',
      autorizacion,
    });
  }
}

@Controller('clientes')
export class ClientesGatewayController {
  constructor(private readonly proxy: ProxyHttpService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('estado') estado?: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    if (estado) q.set('estado', estado);
    return this.proxy.solicitar(BASE, `/clientes?${q}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  async crear(@Body() datos: unknown, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/clientes', { method: 'POST', body: datos, autorizacion });
  }

  @Get('resumen')
  async resumen(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/clientes/resumen', { autorizacion });
  }

  @Get(':id')
  async uno(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/clientes/${id}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id')
  async actualizar(
    @Param('id') id: string,
    @Body() datos: unknown,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, `/clientes/${id}`, {
      method: 'PUT',
      body: datos,
      autorizacion,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/inactivar')
  async inactivar(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/clientes/${id}/inactivar`, {
      method: 'PUT',
      autorizacion,
    });
  }
}

@Controller('contratos')
export class ContratosGatewayController {
  constructor(private readonly proxy: ProxyHttpService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('estado') estado?: string,
    @Query('clienteId') clienteId?: string,
    @Headers('authorization') autorizacion?: string,
  ) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    if (estado) q.set('estado', estado);
    if (clienteId) q.set('clienteId', clienteId);
    return this.proxy.solicitar(BASE, `/contratos?${q}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  async crear(@Body() datos: unknown, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/contratos', { method: 'POST', body: datos, autorizacion });
  }

  @Get('resumen')
  async resumen(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/contratos/resumen', { autorizacion });
  }

  @Get(':id')
  async uno(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/contratos/${id}`, { autorizacion });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/activar')
  async activar(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/contratos/${id}/activar`, {
      method: 'PUT',
      autorizacion,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/suspender')
  async suspender(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/contratos/${id}/suspender`, {
      method: 'PUT',
      autorizacion,
    });
  }
}