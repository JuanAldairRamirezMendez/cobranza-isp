/* Copyright NetAndes Telecom 2026 — Contratos (monolito modular) */

/** Módulo de gestión de contratos.
 * Maneja el estado de los contratos (ACTIVO → SUSPENDIDO → CANCELADO)
 * con máquina de estados y transacciones para consistencia.
 */
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ContratosService } from './contratos.service.js';
import { ContratosController } from './contratos.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [ContratosController],
  providers: [ContratosService],
  exports: [ContratosService],
})
export class ContratosModule {}
