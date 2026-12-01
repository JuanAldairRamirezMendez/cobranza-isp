/* Copyright NetAndes Telecom 2026 — Eventos Module (Consumer) */

import { Module } from '@nestjs/common';
import { EventosController } from './eventos.controller.js';
import { NotificacionesModule } from '../notificaciones/notificaciones.module.js';

@Module({
  imports: [NotificacionesModule],
  controllers: [EventosController],
})
export class EventosModule {}