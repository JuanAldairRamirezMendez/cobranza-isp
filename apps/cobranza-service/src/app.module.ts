/* Copyright NetAndes Telecom 2026 — Cobranza Service */

import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './auth/auth.module.js';
import { ConfigModule } from './config/config.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaludModule } from './salud/salud.module.js';
import { ClientesModule } from './clientes/clientes.module.js';
import { CobrosModule } from './cobros/cobros.module.js';
import { PagosModule } from './pagos/pagos.module.js';
import { RecordatoriosModule } from './recordatorios/recordatorios.module.js';
import { EventosModule } from './eventos/eventos.module.js';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV !== 'production' ? 'debug' : 'info',
        transport: process.env.NODE_ENV !== 'production' ? { target: 'pino-pretty' } : undefined,
      },
    }),
    ScheduleModule.forRoot(),
    ConfigModule,
    PrismaModule,
    SaludModule,
    ClientesModule,
    CobrosModule,
    PagosModule,
    RecordatoriosModule,
    EventosModule,
    AuthModule,
  ],
})
export class AppModule {}
