/* Copyright NetAndes Telecom 2026 — Notificaciones Gateway Controller */

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Headers,
  Inject,
  Req,
} from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { Roles } from '../auth/roles.decorator.js';
import type { Request } from 'express';

const BASE = 'NOTIFICACIONES_SERVICE_URL';

@Controller('notificaciones')
export class NotificacionesGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Get()
  async listar(
    @Query('cobroId') cobroId?: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    const q = new URLSearchParams();
    if (cobroId) q.set('cobroId', cobroId);
    const queryStr = q.toString() ? `?${q}` : '';
    return this.proxy.solicitar(BASE, `/notificaciones${queryStr}`, { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN')
  @Post('enviar-pendientes')
  @HttpCode(200)
  async enviarPendientes(
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/notificaciones/enviar-pendientes', {
      method: 'POST',
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Post('crear')
  @HttpCode(201)
  async crear(
    @Body() datos: unknown,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/notificaciones/crear', {
      method: 'POST',
      body: datos,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Get(':id')
  async uno(
    @Param('id') id: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/notificaciones/${id}`, { autorizacion, correlationId: req?.correlationId });
  }
}
