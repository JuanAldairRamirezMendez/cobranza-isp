/* Copyright NetAndes Telecom 2026 — Notificaciones Module */

import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { NotificacionesModule } from './notificaciones/notificaciones.module.js';
import { EventosModule } from './eventos/eventos.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaludModule } from './salud/salud.module.js';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV !== 'production' ? 'debug' : 'info',
        transport: process.env.NODE_ENV !== 'production' ? { target: 'pino-pretty' } : undefined,
      },
    }),
    PrismaModule,
    NotificacionesModule,
    EventosModule,
    SaludModule,
  ],
})
export class AppModule {}