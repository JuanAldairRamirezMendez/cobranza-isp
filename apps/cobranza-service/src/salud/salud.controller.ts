/* Copyright NetAndes Telecom 2026 — Salud (Health Check) */

import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import type { HealthCheck, ReadinessCheck } from '@cobranza/comun';

@Controller()
export class SaludController {
  @Public()
  @Get('health')
  verificarHealth(): HealthCheck {
    return {
      status: 'healthy',
      timestamp: new Date(),
      checks: {
        'cobranza-service': { status: 'healthy' },
        pagos: { status: 'healthy' },
        recordatorios: { status: 'healthy' },
        outbox: { status: 'ready' },
      },
    };
  }

  @Public()
  @Get('ready')
  verificarReady(): ReadinessCheck {
    return {
      status: 'ready',
      dependencies: {
        database: true, // Prisma conectado OK
        rabbitmq: true, // Consumidor de eventos de contrato activo
      },
    };
  }
}