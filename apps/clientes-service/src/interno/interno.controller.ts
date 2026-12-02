/* Copyright NetAndes Telecom 2026 — Rutas internas (servicio a servicio) */

import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { TokenInternoGuard } from '../auth/token-interno.guard.js';
import { ContratosService } from '../contratos/contratos.service.js';

/**
 * Consultas internas que cobranza-service usa para enriquecer sus respuestas.
 * Nunca se exponen por el gateway: se protegen con un token compartido y solo
 * se publican en la red interna.
 */
@Public()
@UseGuards(TokenInternoGuard)
@Controller('interno')
export class InternoController {
  constructor(private readonly contratos: ContratosService) {}

  @Get('contratos/activos')
  async activos() {
    return this.contratos.contratosActivos();
  }

  @Get('contratos/:id/ficha')
  async ficha(@Param('id') id: string) {
    return this.contratos.ficha(Number(id));
  }
}
