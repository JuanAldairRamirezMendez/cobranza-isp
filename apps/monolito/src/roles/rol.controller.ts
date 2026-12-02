/* Copyright NetAndes Telecom 2026 — Roles Controller (proxy temporal a auth-service) */

import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { RolService } from './rol.service.js';

@Controller('roles')
export class RolController {
  constructor(private readonly servicio: RolService) {}

  @Get()
  async listar(@Headers('authorization') autorizacion?: string) {
    return this.servicio.findAll(autorizacion);
  }

  @Post()
  async crear(@Body() datos: { nombre: unknown }, @Headers('authorization') autorizacion?: string) {
    return this.servicio.findByName(datos?.nombre, autorizacion);
  }
}
