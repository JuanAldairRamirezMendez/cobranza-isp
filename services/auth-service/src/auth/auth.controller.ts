/* Copyright NetAndes Telecom 2026 — Auth Controller */

import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from './public.decorator.js';
import { Roles } from './roles.decorator.js';
import { AuthService } from './auth.service.js';
import type { UsuarioAutenticado } from './jwt.strategy.js';

type PeticionConUsuario = { user: UsuarioAutenticado };

type PeticionInterna = Request & { correlationId?: string };

@Controller('auth')
export class AuthController {
  constructor(private readonly servicio: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() cuerpo: { correo: string; contrasena: string; codigoMfa?: string }) {
    return this.servicio.iniciarSesion(cuerpo.correo, cuerpo.contrasena, cuerpo.codigoMfa);
  }

  @Public()
  @Post('registro')
  @HttpCode(201)
  async registro(@Body() cuerpo: { nombre: string; correo: string; contrasena: string }) {
    return this.servicio.registrarPublico(cuerpo);
  }

  @Public()
  @Post('recuperar-contrasena')
  @HttpCode(200)
  async recuperarContrasena(
    @Body() cuerpo: { correo: string },
    @Req() req: PeticionInterna,
  ) {
    return this.servicio.recuperarContrasena(cuerpo?.correo ?? '', req.correlationId ?? 'sin-correlacion');
  }

  @Public()
  @Post('definir-contrasena')
  @HttpCode(200)
  async definirContrasena(@Body() cuerpo: { token: string; contrasena: string }) {
    return this.servicio.definirContrasena(cuerpo?.token ?? '', cuerpo?.contrasena ?? '');
  }

  @Get('perfil')
  obtenerPerfil(@Req() req: PeticionConUsuario) {
    return this.servicio.obtenerPerfilCompleto(req.user.id, req.user);
  }

  @Post('mfa/configurar')
  @HttpCode(200)
  configurarMfa(@Req() req: PeticionConUsuario) {
    return this.servicio.configurarMfa(req.user.id);
  }

  @Post('mfa/activar')
  @HttpCode(200)
  activarMfa(@Req() req: PeticionConUsuario, @Body() cuerpo: { codigo: string }) {
    return this.servicio.activarMfa(req.user.id, cuerpo?.codigo ?? '');
  }

  @Post('mfa/desactivar')
  @HttpCode(200)
  desactivarMfa(@Req() req: PeticionConUsuario, @Body() cuerpo: { codigo: string }) {
    return this.servicio.desactivarMfa(req.user.id, cuerpo?.codigo ?? '');
  }

  @Roles('ADMIN')
  @Put('usuario/:id/rol')
  async actualizarRol(@Param('id') id: string, @Body('rol') rol: unknown) {
    return this.servicio.cambiarRol(Number(id), rol);
  }

  /** Cambio de la propia contraseña. */
  @Put('contrasena')
  async cambiarContrasena(
    @Req() req: PeticionConUsuario,
    @Body() cuerpo: { actual: string; nueva: string },
  ) {
    return this.servicio.cambiarContrasena(req.user.id, cuerpo.actual, cuerpo.nueva);
  }

  @Roles('ADMIN')
  @Post('usuarios')
  @HttpCode(201)
  async crearUsuario(@Body() cuerpo: { correo: string; contrasena: string; rol: unknown; nombre?: string }) {
    return this.servicio.crearUsuario(cuerpo);
  }

  @Roles('ADMIN')
  @Get('usuarios')
  async listarUsuarios(@Query('page') page?: string, @Query('itemsPorPagina') itemsPorPagina?: string) {
    return this.servicio.listarUsuarios(Number(page ?? '0'), Number(itemsPorPagina ?? '20'));
  }

  @Roles('ADMIN')
  @Put('usuarios/:id/contrasena')
  async redefinirContrasena(@Param('id') id: string, @Body() cuerpo: { contrasena: string }) {
    return this.servicio.redefinirContrasena(Number(id), cuerpo.contrasena);
  }
}
