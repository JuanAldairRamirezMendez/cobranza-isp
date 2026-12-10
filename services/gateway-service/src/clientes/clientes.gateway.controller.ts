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
  Req,
} from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { Roles } from '../auth/roles.decorator.js';
import type { Request } from 'express';

const BASE = 'CLIENTES_SERVICE_URL';

@Controller('planes')
export class PlanesGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/planes${queryStr}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  @HttpCode(201)
  async crear(
    @Body() cuerpo: { nombre: string; velocidadMbps: number; precioMensual: number },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/planes', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get(':id')
  async obtener(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/planes/${id}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id')
  async actualizar(
    @Param('id') id: string,
    @Body() cuerpo: { nombre?: string; velocidadMbps?: number; precioMensual?: number; activo?: boolean },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/planes/${id}`, {
      method: 'PUT',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN')
  @Delete(':id')
  @HttpCode(204)
  async eliminar(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/planes/${id}`, {
      method: 'DELETE',
      autorizacion,
      correlationId: req?.correlationId,
    });
  }
}

@Controller('clientes')
export class ClientesGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/clientes${queryStr}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  @HttpCode(201)
  async crear(
    @Body() cuerpo: { tipoDocumento: string; documento: string; nombres: string; direccion: string; telefono: string; correo: string; consentimientoDatos?: boolean },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/clientes', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get(':id')
  async obtener(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/clientes/${id}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id')
  async actualizar(
    @Param('id') id: string,
    @Body() cuerpo: { nombres?: string; direccion?: string; telefono?: string; correo?: string; activo?: boolean },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/clientes/${id}`, {
      method: 'PUT',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN')
  @Delete(':id')
  @HttpCode(204)
  async eliminar(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/clientes/${id}`, {
      method: 'DELETE',
      autorizacion,
      correlationId: req?.correlationId,
    });
  }
}

@Controller('contratos')
export class ContratosGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Get()
  async listar(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Query('estado') estado?: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    if (estado) q.set('estado', estado);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/contratos${queryStr}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Post()
  @HttpCode(201)
  async crear(
    @Body() cuerpo: { clienteId: number; planId: number; diaVencimiento: number; precioMensual: number },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/contratos', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get(':id')
  async obtener(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/contratos/${id}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/suspender')
  async suspender(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/contratos/${id}/suspender`, {
      method: 'PUT',
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put(':id/cambiar-estado/:nuevoEstado')
  async cambiarEstado(
    @Param('id') id: string,
    @Param('nuevoEstado') nuevoEstado: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/contratos/${id}/cambiar-estado/${nuevoEstado}`, {
      method: 'PUT',
      autorizacion,
      correlationId: req?.correlationId,
    });
  }
}
