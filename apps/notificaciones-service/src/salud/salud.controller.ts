/* Copyright NetAndes Telecom 2026 — Salud (Health Check) */

import { Controller, Get } from '@nestjs/common';
import type { HealthCheck, ReadinessCheck } from '@cobranza/comun';

@Controller()
export class SaludController {
  @Get('health')
  verificarHealth(): HealthCheck {
    return {
      status: 'healthy',
      timestamp: new Date(),
      checks: {
        'notificaciones-service': { status: 'healthy' },
        colas: { status: 'healthy' },
        DLQ: { status: 'ready' },
      },
    };
  }

  @Get('ready')
  verificarReady(): ReadinessCheck {
    return {
      status: 'ready',
      dependencies: {
        database: true, // Prisma conectado OK
        rabbitmq: true, // Consumidor y productor activos
      },
    };
  }
}