/* Copyright NetAndes Telecom 2026 — Clientes Service App Module */

import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule } from './config/config.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SaludModule } from './salud/salud.module.js';
import { EventosModule } from './eventos/eventos.module.js';
import { PlanesModule } from './planes/planes.module.js';
import { ClientesModule } from './clientes/clientes.module.js';
import { ContratosModule } from './contratos/contratos.module.js';
import { InternoModule } from './interno/interno.module.js';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV !== 'production' ? 'debug' : 'info',
        transport: process.env.NODE_ENV !== 'production' ? { target: 'pino-pretty' } : undefined,
      },
    }),
    ConfigModule,
    PrismaModule,
    AuthModule,
    SaludModule,
    EventosModule,
    PlanesModule,
    ClientesModule,
    ContratosModule,
    InternoModule,
  ],
})
export class AppModule {}
