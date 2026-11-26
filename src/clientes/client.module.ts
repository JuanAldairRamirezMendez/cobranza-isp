/* Copyright NetAndes Telecom 2026 — Clientes (monolito modular) */

/** Módulo de gestión de clientes.
 * Provee CRUD completo con validación de DNI/RUC/CE único y soft-delete.
 */
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ClienteController } from './clientes.controller.js';
import { ClientesModuleService } from './clientes.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ClienteController],
  providers: [ClientesModuleService],
  exports: [ClientesModuleService],
})
export class ClientesModule {}
