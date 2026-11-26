import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function iniciar() {
  const app = await NestFactory.create(AppModule);
  // Permite cerrar limpio cuando Docker/Railway envían SIGTERM
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
await iniciar();
