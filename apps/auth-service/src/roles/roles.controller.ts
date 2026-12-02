/* Copyright NetAndes Telecom 2026 — Roles Controller (auth-service) */

import { Body, Controller, Get, Post } from '@nestjs/common';
import { RolesService } from './roles.service.js';

@Controller('roles')
export class RolesController {
  constructor(private readonly servicio: RolesService) {}

  @Get()
  async listar() {
    return this.servicio.findAll();
  }

  @Post()
  async crear(@Body() datos: { nombre: unknown }) {
    return this.servicio.crear(datos?.nombre);
  }
}
