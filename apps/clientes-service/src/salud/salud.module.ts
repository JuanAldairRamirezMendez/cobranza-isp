/* Copyright NetAndes Telecom 2026 — Salud Module */

import { Module } from '@nestjs/common';
import { SaludController } from './salud.controller.js';

@Module({
  controllers: [SaludController],
})
export class SaludModule {}
