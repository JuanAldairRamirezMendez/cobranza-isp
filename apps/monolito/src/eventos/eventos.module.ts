/* Copyright NetAndes Telecom 2026 — Eventos Module (Publisher) */

import { Module, Global } from '@nestjs/common';
import { ClientProxyFactory, Transport } from '@nestjs/microservices';
import { EventosService } from './eventos.service.js';

@Global()
@Module({
  providers: [
    {
      provide: 'EVENTOS_CLIENT',
      useFactory: () => {
        return ClientProxyFactory.create({
          transport: Transport.RMQ,
          options: {
            urls: [process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672'],
            exchange: 'cobranza',
            exchangeType: 'topic',
            wildcards: true,
          },
        });
      },
    },
    EventosService,
  ],
  exports: [EventosService, 'EVENTOS_CLIENT'],
})
export class EventosModule {}