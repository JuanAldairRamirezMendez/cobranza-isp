/* Copyright NetAndes Telecom 2026 — Notificaciones Module */

import { Module } from '@nestjs/common';
import { NotificacionesModule } from './notificaciones/notificaciones.module.js';
import { EventosModule } from './eventos/eventos.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, NotificacionesModule, EventosModule],
})
export class AppModule {}