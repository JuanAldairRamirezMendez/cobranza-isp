/* Copyright NetAndes Telecom 2026 — Cobros (proxy temporal) */

import { Module } from '@nestjs/common';
import { CobrosController } from './cobros.controller.js';
import { CobrosService } from './cobros.service.js';

@Module({
  controllers: [CobrosController],
  providers: [CobrosService],
  exports: [CobrosService],
})
export class CobrosModule {}
