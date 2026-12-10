/* Copyright NetAndes Telecom 2026 — Clientes Service Entry Point */

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

/**
 * clientes-service es dueño de planes, clientes y contratos (base lógica
 * `clientes`). Publica ContratoActivado/Actualizado/Suspendido para que
 * cobranza-service mantenga su copia local, y expone /interno solo a otros
 * servicios (token compartido).
 */
async function iniciar() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3001);
}

await iniciar();
