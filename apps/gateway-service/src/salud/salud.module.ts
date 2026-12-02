/* Copyright NetAndes Telecom 2026 — Salud Gateway Module */

import { Module } from '@nestjs/common';
import { SaludGatewayController } from './salud.controller.js';

@Module({
  controllers: [SaludGatewayController],
})
export class SaludModule {}