/* Copyright NetAndes Telecom 2026 — Cobros */

import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CobrosService } from './cobros.service.js';
import { CobrosController } from './cobros.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [CobrosController],
  providers: [CobrosService],
  exports: [CobrosService],
})
export class CobrosModule {}