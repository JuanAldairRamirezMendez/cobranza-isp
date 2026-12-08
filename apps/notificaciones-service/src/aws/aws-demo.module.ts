/* Copyright NetAndes Telecom 2026 — Módulo de demostración con AWS Emulator */

import { Module } from '@nestjs/common';
import { AwsDemoService } from './aws-demo.service.js';

@Module({
  providers: [AwsDemoService],
  exports: [AwsDemoService],
})
export class AwsDemoModule {}
