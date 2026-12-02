/* Copyright NetAndes Telecom 2026 — Rol Controller */

import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { RolService } from './rol.service.js';
import { RolUsuario } from '../generated/prisma/client.js';

@Controller('roles')
export class RolController {
  constructor(private readonly servicio: RolService) {}

  @Get()
  async listar() {
    return this.servicio.findAll();
  }

  @Post()
  async crear(@Body() datos: { nombre: RolUsuario }) {
    return this.servicio.findByName(datos.nombre);
  }
}