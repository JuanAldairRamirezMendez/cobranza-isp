/* Copyright NetAndes Telecom 2026 — Cobranza Service Entry Point */

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module.js';

const registro = new Logger('CobranzaBootstrap');

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();

  // Consumidor de eventos de contrato (mantiene la copia local). Si RabbitMQ
  // no está disponible el servicio HTTP arranca igual: la copia se reconcilia
  // cuando el broker vuelva (o con el script de copia inicial).
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.RMQ,
    options: {
      urls: [process.env.RABBITMQ_URL ?? 'amqp://guest:guest@localhost:5672'],
      queue: 'cobranza',
      queueOptions: { durable: true },
      exchange: 'cobranza',
      exchangeType: 'topic',
      wildcards: true,
      noAck: false,
      nackOnInternalError: true,
      prefetchCount: 10,
    },
  });

  try {
    await app.startAllMicroservices();
  } catch (error) {
    registro.warn(
      `No se pudo iniciar el consumidor RabbitMQ (los eventos de contrato no se aplicarán): ${
        error instanceof Error ? error.message : 'desconocido'
      }`,
    );
  }

  await app.listen(process.env.PORT ?? 3005);
  registro.log(`cobranza-service escuchando en el puerto ${process.env.PORT ?? 3005}`);
}

void bootstrap();
