/* Copyright NetAndes Telecom 2026 — Cobros Module (cobranza-service) */

import { Module } from '@nestjs/common';
import { ClientesModule } from '../clientes/clientes.module.js';
import { CobrosController } from './cobros.controller.js';
import { CobrosService } from './cobros.service.js';

@Module({
  imports: [ClientesModule],
  controllers: [CobrosController],
  providers: [CobrosService],
  exports: [CobrosService],
})
export class CobrosModule {}
