/* Copyright NetAndes Telecom 2026 — Planes */

/** Módulo de gestión de planes.
 * Provee CRUD completo para definir los servicios (velocidades) que pueden tener los contratos.
 * Validación de nombre único por plan activo.
 */
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PlanesController } from './planes.controller.js';
import { PlanesService } from './planes.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [PlanesController],
  providers: [PlanesService],
  exports: [PlanesService],
})
export class PlanesModule {}
