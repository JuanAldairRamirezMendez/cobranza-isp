/* Copyright NetAndes Telecom 2026 — Seguridad Controller */

import { Body, Controller, Get, HttpCode, Post, Put, Param, Req } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { SeguridadService, type UsuarioAutenticado } from './seguridad.service.js';
import type { RolUsuario } from '../generated/prisma/client.js';

type PeticionConUsuario = { user: UsuarioAutenticado };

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
  obtenerPerfil(@Req() req: PeticionConUsuario): UsuarioAutenticado {
    return req.user;
  }

  @Roles('ADMIN')
  @Put('usuario/:id/rol')
  async actualizarRol(@Param('id') id: number, @Body('rol') rol: RolUsuario) {
    return { actualizado: true, id, nuevoRol: rol };
  }
}