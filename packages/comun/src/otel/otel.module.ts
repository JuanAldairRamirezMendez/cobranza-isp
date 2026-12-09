/* Copyright NetAndes Telecom 2026 — OpenTelemetry Módulo Compartido */

import { Module } from '@nestjs/common';
import { OtelService } from './otel.service.js';

@Module({
  providers: [OtelService],
  exports: [OtelService],
})
export class OtelModule {}