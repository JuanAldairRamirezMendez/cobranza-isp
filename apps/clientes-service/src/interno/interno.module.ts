/* Copyright NetAndes Telecom 2026 — Interno Module */

import { Module } from '@nestjs/common';
import { ContratosModule } from '../contratos/contratos.module.js';
import { InternoController } from './interno.controller.js';

@Module({
  imports: [ContratosModule],
  controllers: [InternoController],
})
export class InternoModule {}
