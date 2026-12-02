/* Copyright NetAndes Telecom 2026 — Auth Controller */

import { Body, Controller, Get, HttpCode, Param, Post, Put, Req } from '@nestjs/common';
import { Public } from './public.decorator.js';
import { Roles } from './roles.decorator.js';
import { AuthService } from './auth.service.js';
import type { UsuarioAutenticado } from './jwt.strategy.js';

type PeticionConUsuario = { user: UsuarioAutenticado };

@Controller('auth')
export class AuthController {
  constructor(private readonly servicio: AuthService) {}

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
  async actualizarRol(@Param('id') id: string, @Body('rol') rol: unknown) {
    return this.servicio.cambiarRol(Number(id), rol);
  }
}
