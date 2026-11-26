/* Copyright NetAndes Telecom 2026 — Seguridad Controller */

import { Controller, Post, Body, UseGuards, Request, Get, Put, Param, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { SeguridadService } from './seguridad.service.js';
import { RolGuard } from './rol.guard.js';

@Controller('auth')
export class SeguridadController {
  constructor(private readonly servicio: SeguridadService) {}

  @Post('login')
  async login(@Body() body: { correo: string; contrasena: string }) {
    // Buscar usuario por correo
    const usuario = await this.servicio.prisma.usuario.findUnique({
      where: { correo: body.correo },
    });

    if (!usuario || usuario.hashContrasena !== body.contrasena) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    return {
      acceso: await this.servicio.generarToken(usuario.id, usuario.rol, usuario.correo),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('perfil')
  obtenerPerfil(@Request() req: { user: { id: number; rol: string; correo: string } }) {
    return req.user;
  }

  @UseGuards(RolGuard)
  @Put('usuario/:id/rol')
  actualizarRol(@Param('id') id: number, @Body('rol') rol: string, @Request() req: { user: { id: number; rol: string; correo: string } }) {
    return { actualizado: true, id, nuevoRol: rol };
  }
}