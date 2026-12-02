/* Copyright NetAndes Telecom 2026 — Salud (Health Check) */

import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';

@Controller('health')
export class SaludController {
  @Public()
  @Get()
  verificar(): { status: string; servicio: string } {
    return { status: 'ok', servicio: 'clientes-service' };
  }
}
