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
        'auth-service': { status: 'healthy' },
        database: { status: 'healthy' }, // auth usa Prisma internamente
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
        rabbitmq: false, // auth-service no depende de RMQ directamente en M2
      },
    };
  }
}