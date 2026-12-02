/* Copyright NetAndes Telecom 2026 — Eventos Module (Publisher + Consumer) */

import { Global, Module } from '@nestjs/common';
import { ClientProxyFactory, Transport } from '@nestjs/microservices';
import { EventosService } from './eventos.service.js';
import { ContratosEventosController } from './contratos-eventos.controller.js';

@Global()
@Module({
  controllers: [ContratosEventosController],
  providers: [
    {
      provide: 'EVENTOS_CLIENT',
      useFactory: () =>
        ClientProxyFactory.create({
          transport: Transport.RMQ,
          options: {
            urls: [process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672'],
            exchange: 'cobranza',
            exchangeType: 'topic',
            wildcards: true,
          },
        }),
    },
    EventosService,
  ],
  exports: [EventosService, 'EVENTOS_CLIENT'],
})
export class EventosModule {}
