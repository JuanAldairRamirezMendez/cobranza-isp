/* Copyright NetAndes Telecom 2026 — Notificaciones Service Entry Point */

import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { connect, Channel } from 'amqplib';
import { AppModule } from './app.module.js';

const COLA_DLQ = 'notificaciones.dlq';
const EXCHANGE_DLQ = 'notificaciones.dlq.exchange';

/**
 * Declara el exchange y la cola DLQ de respaldo antes de arrancar el consumidor.
 * La cola principal se declara con arguments "x-dead-letter-*" vía queueOptions
 * (el ServerRMQ de Nest los pasa a assertQueue), de modo que un mensaje rechazado
 * (nack sin requeue) termina en la DLQ en lugar de perderse.
 */
async function prepararRabbitMQ(): Promise<void> {
  const url = process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672';
  const conexion = await connect(url);
  const canal: Channel = await conexion.createChannel();

  await canal.assertExchange(EXCHANGE_DLQ, 'topic', { durable: true });
  await canal.assertQueue(COLA_DLQ, { durable: true });
  // Binding '#' para que cualquier mensaje redirigido (x-dead-letter-routing-key)
  // llegue a la cola DLQ, sea cual sea su routing key original.
  await canal.bindQueue(COLA_DLQ, EXCHANGE_DLQ, '#');
  console.log(`[DLQ] Exchange '${EXCHANGE_DLQ}' y cola '${COLA_DLQ}' listos.`);

  await conexion.close();
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  await prepararRabbitMQ();

  // Configurar microservicio RabbitMQ
  const microservice = app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.RMQ,
    options: {
      urls: [process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672'],
      queue: 'notificaciones',
      queueOptions: {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': EXCHANGE_DLQ,
          'x-dead-letter-routing-key': '#',
        },
      },
      exchange: 'cobranza',
      exchangeType: 'topic',
      wildcards: true,
      // Consumo manual: el mensaje queda pendiente hasta que el handler termine.
      // Con nackOnInternalError, un fallo nackea y reenvía a la DLQ.
      noAck: false,
      nackOnInternalError: true,
      prefetchCount: 10,
    },
  });

  await microservice.listen();
  await app.listen(process.env.PORT ?? 3001);
  console.log(`Notificaciones Service escuchando en puerto ${process.env.PORT ?? 3001} y consumiendo RabbitMQ`);
}

void bootstrap();
