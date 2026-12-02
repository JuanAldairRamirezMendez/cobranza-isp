/* Copyright NetAndes Telecom 2026 — Notificaciones Controller (HTTP) */

import { Controller, Get, Query, Param, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { NotificacionesService } from './notificaciones.service.js';
import type { RecordatorioInput } from './notificaciones.service.js';

@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly notificaciones: NotificacionesService) {}

  @Get()
  async listar(@Query('cobroId') cobroId?: string) {
    const id = cobroId ? parseInt(cobroId, 10) : undefined;
    return this.notificaciones.obtenerRecordatorios(id);
  }

  @Get(':id')
  async obtener(@Param('id') id: string) {
    const recordatorio = await this.notificaciones.obtenerRecordatorios(parseInt(id, 10));
    if (!recordatorio.length) {
      return { mensaje: 'No encontrado' };
    }
    return recordatorio[0];
  }

  @Post('enviar-pendientes')
  @HttpCode(HttpStatus.OK)
  async enviarPendientes() {
    const count = await this.notificaciones.enviarRecordatoriosPendientes();
    return { enviados: count };
  }

  @Post('crear')
  @HttpCode(HttpStatus.CREATED)
  async crear(@Body() body: RecordatorioInput) {
    await this.notificaciones.crearRecordatorioSiNoExiste(body.cobroId, body.tipo, body.fechaVencimiento);
    return { mensaje: 'Recordatorio creado o ya existía' };
  }
}