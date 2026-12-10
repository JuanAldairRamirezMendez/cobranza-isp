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
  Req,
} from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { Roles } from '../auth/roles.decorator.js';
import type { Request } from 'express';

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
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/cobros/generar', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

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
    return this.proxy.solicitar(BASE, `/cobros${queryStr}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get('resumen')
  async resumen(
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/cobros/resumen', { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get(':id')
  async obtener(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/cobros/${id}`, { autorizacion, correlationId: req?.correlationId });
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
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/pagos', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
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
    return this.proxy.solicitar(BASE, `/pagos${queryStr}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get(':id')
  async obtener(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/pagos/${id}`, { autorizacion, correlationId: req?.correlationId });
  }
}

@Controller('recordatorios')
export class RecordatoriosGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN', 'COBRANZA')
  @Post('generar')
  @HttpCode(200)
  async generar(
    @Body() cuerpo: { fecha?: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/recordatorios/generar', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Get('config')
  async obtenerConfiguracion(
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/recordatorios/config', {
      method: 'GET',
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN', 'COBRANZA')
  @Put('config')
  @HttpCode(200)
  async actualizarConfiguracion(
    @Body() cuerpo: {
      diasVencimientoAnticipado?: number;
      diasMinimosParaRecordatorio?: number;
      habilitado?: boolean;
    },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/recordatorios/config', {
      method: 'PUT',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }
}
