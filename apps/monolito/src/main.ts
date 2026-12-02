import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

/**
 * Punto de entrada del monolito modular.
 *
 * Desde M2 los usuarios y el login viven en auth-service; la siembra del primer
 * administrador (ADMIN_*) se movió allí. El monolito conserva la tabla Usuario
 * como copia legacy para las claves foráneas de Pago/Auditoria hasta el corte final.
 */
async function iniciar() {
  const app = await NestFactory.create(AppModule);
  // Permite cerrar limpio cuando Docker/Railway envían SIGTERM
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}

await iniciar();
