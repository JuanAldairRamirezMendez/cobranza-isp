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
    @Query('estado') estado?: string,
    @Query('periodo') periodo?: string,
    @Query('clienteId') clienteId?: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    const q = new URLSearchParams();
    if (page) q.set('page', page);
    if (itemsPorPagina) q.set('itemsPorPagina', itemsPorPagina);
    if (estado) q.set('estado', estado);
    if (periodo) q.set('periodo', periodo);
    if (clienteId) q.set('clienteId', clienteId);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/cobros${queryStr}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN', 'COBRANZA', 'GERENCIA', 'AUDITOR')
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
    @Body()
    cuerpo: {
      cobroId: number;
      monto: number | string;
      medioPago?: string;
      metodoPago?: string;
      referencia?: string;
      registradoPorId?: number;
    },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    // El servicio de cobranza espera `metodoPago` y `monto` como string.
    const body = {
      cobroId: cuerpo.cobroId,
      monto: String(cuerpo.monto),
      metodoPago: cuerpo.metodoPago ?? cuerpo.medioPago,
      referencia: cuerpo.referencia,
      registradoPorId: cuerpo.registradoPorId,
    };
    return this.proxy.solicitar(BASE, '/pagos', {
      method: 'POST',
      body,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN', 'COBRANZA', 'GERENCIA')
  @Get('cobro/:cobroId')
  async listarPorCobro(
    @Param('cobroId') cobroId: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/pagos/cobro/${cobroId}`, {
      autorizacion,
      correlationId: req?.correlationId,
    });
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
