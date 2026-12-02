/* Copyright NetAndes Telecom 2026 — Auth Service Entry Point */

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { PrismaService } from './prisma/prisma.service.js';
import { hashearContrasena } from './auth/password.util.js';

/**
 * Crea el primer administrador a partir de variables de entorno (ADMIN_CORREO,
 * ADMIN_PASSWORD, ADMIN_NOMBRE). Es idempotente: solo actúa si no hay ningún ADMIN.
 *
 * Desde M2 esta siembra vive aquí, no en el monolito: el auth-service es la
 * fuente de verdad de usuarios y roles.
 */
async function sembrarAdmin(prisma: PrismaService): Promise<void> {
  const correo = process.env.ADMIN_CORREO;
  const contrasena = process.env.ADMIN_PASSWORD;
  if (!correo || !contrasena) {
    return;
  }
  const existente = await prisma.usuario.findFirst({ where: { rol: 'ADMIN' } });
  if (existente) {
    return;
  }
  await prisma.usuario.create({
    data: {
      nombre: process.env.ADMIN_NOMBRE ?? 'Administrador',
      correo,
      hashContrasena: hashearContrasena(contrasena),
      rol: 'ADMIN',
    },
  });
  console.log('Administrador inicial creado desde variables de entorno (auth-service).');
}

async function iniciar() {
  const app = await NestFactory.create(AppModule);
  // Permite cerrar limpio cuando Docker/Railway envían SIGTERM
  app.enableShutdownHooks();
  await sembrarAdmin(app.get(PrismaService));
  await app.listen(process.env.PORT ?? 3002);
}

await iniciar();
