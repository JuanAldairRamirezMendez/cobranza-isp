/* Copyright NetAndes Telecom 2026 — Seguridad Controller (proxy temporal a auth-service) */

import { Body, Controller, Get, Headers, HttpCode, Param, Post, Put, Req } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { SeguridadService } from './seguridad.service.js';
import type { RolUsuario } from '../generated/prisma/client.js';

type PeticionConUsuario = { user: { id: number; rol: string; correo: string } };

@Controller('auth')
export class SeguridadController {
  constructor(private readonly servicio: SeguridadService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() cuerpo: { correo: string; contrasena: string }) {
    return this.servicio.iniciarSesion(cuerpo.correo, cuerpo.contrasena);
  }

  @Get('perfil')
  obtenerPerfil(@Req() req: PeticionConUsuario) {
    return req.user;
  }

  @Roles('ADMIN')
  @Put('usuario/:id/rol')
  async actualizarRol(
    @Param('id') id: string,
    @Body('rol') rol: RolUsuario,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.servicio.cambiarRol(Number(id), rol, autorizacion);
  }
}
