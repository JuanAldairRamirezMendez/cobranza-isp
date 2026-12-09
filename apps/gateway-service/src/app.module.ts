/* Copyright NetAndes Telecom 2026 — API Gateway App Module */

import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule } from './config/config.module.js';
import { ComunModule } from './comun/comun.module.js';
import { CorrelationIdMiddleware } from './comun/correlation-id.middleware.js';
import { AuthModule } from './auth/auth.module.js';
import { SaludModule } from './salud/salud.module.js';
import { AuthGatewayController, RolesGatewayController } from './auth/auth.gateway.controller.js';
import {
  PlanesGatewayController,
  ClientesGatewayController,
  ContratosGatewayController,
} from './clientes/clientes.gateway.controller.js';
import {
  CobrosGatewayController,
  PagosGatewayController,
  RecordatoriosGatewayController,
} from './cobranza/cobranza.gateway.controller.js';
import { NotificacionesGatewayController } from './notificaciones/notificaciones.gateway.controller.js';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.NODE_ENV !== 'production' ? 'debug' : 'info',
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty' }
            : undefined,
      },
    }),
    ConfigModule,
    ComunModule,
    AuthModule,
    SaludModule,
  ],
  controllers: [
    AuthGatewayController,
    RolesGatewayController,
    PlanesGatewayController,
    ClientesGatewayController,
    ContratosGatewayController,
    CobrosGatewayController,
    PagosGatewayController,
    RecordatoriosGatewayController,
    NotificacionesGatewayController,
  ],
  providers: [
    CorrelationIdMiddleware,
  ],
})
export class AppModule {}
