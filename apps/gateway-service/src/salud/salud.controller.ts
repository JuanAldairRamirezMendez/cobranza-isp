/* Copyright NetAndes Telecom 2026 — Salud Gateway Controller */

import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';

@Controller('health')
export class SaludGatewayController {
  @Public()
  @Get()
  verificar() {
    return { status: 'ok', service: 'gateway' };
  }
}