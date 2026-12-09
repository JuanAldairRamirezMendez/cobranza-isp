/* Copyright NetAndes Telecom 2026 — Salud Gateway Controller */

import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import type { HealthCheck, ReadinessCheck } from '@cobranza/comun';

@Controller()
export class SaludGatewayController {
  @Public()
  @Get('health')
  verificarHealth(): HealthCheck {
    return {
      status: 'healthy',
      timestamp: new Date(),
      checks: {
        gateway: { status: 'healthy' },
      },
    };
  }

  @Public()
  @Get('ready')
  verificarReady(): ReadinessCheck {
    return {
      status: 'ready',
      dependencies: {
        database: true, // Gateway no tiene persistencia directa
        rabbitmq: true,
      },
    };
  }
}