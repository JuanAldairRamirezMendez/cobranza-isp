/* Copyright NetAndes Telecom 2026 — Salud (Health Check) */

/** Endpoint de health check para Kubernetes / service mesh.
 * Devuelve status 200 cuando la aplicación está funcionando correctamente.
 */
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { SaludController } from './salud.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [SaludController],
})
export class SaludModule {}
