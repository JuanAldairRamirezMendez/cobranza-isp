/* Copyright NetAndes Telecom 2026 — Auditoría Module (gateway) */

import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditoriaService } from './auditoria.service.js';
import { AuditoriaInterceptor } from './auditoria.interceptor.js';
import { AuditoriaGatewayController } from './auditoria.controller.js';

@Module({
  controllers: [AuditoriaGatewayController],
  providers: [
    AuditoriaService,
    { provide: APP_INTERCEPTOR, useClass: AuditoriaInterceptor },
  ],
})
export class AuditoriaModule {}
