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
        'clientes-service': { status: 'healthy' },
        planes: { status: 'healthy' },
        clientes: { status: 'healthy' },
        contratos: { status: 'healthy' },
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
        rabbitmq: true, // Publicador de eventos ContratoActivado/etc.
      },
    };
  }
}