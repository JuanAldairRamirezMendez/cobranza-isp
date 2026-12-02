/* Copyright NetAndes Telecom 2026 — Auth Gateway Controller */

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Req,
  Headers,
  Inject,
} from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';

const BASE = 'AUTH_SERVICE_URL';

@Controller('auth')
export class AuthGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() cuerpo: { correo: string; contrasena: string },
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, '/auth/login', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
    });
  }

  @Get('perfil')
  async obtenerPerfil(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/auth/perfil', { autorizacion });
  }

  @Roles('ADMIN')
  @Put('usuario/:id/rol')
  async actualizarRol(
    @Param('id') id: string,
    @Body('rol') rol: unknown,
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, `/auth/usuario/${id}/rol`, {
      method: 'PUT',
      body: { rol },
      autorizacion,
    });
  }
}

@Controller('roles')
export class RolesGatewayController {
  constructor(private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN')
  @Get()
  async listar(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/roles', { autorizacion });
  }

  @Roles('ADMIN')
  @Post()
  async crear(
    @Body() datos: { nombre: string; descripcion?: string },
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, '/roles', {
      method: 'POST',
      body: datos,
      autorizacion,
    });
  }

  @Roles('ADMIN')
  @Put(':id')
  async actualizar(
    @Param('id') id: string,
    @Body() datos: { nombre?: string; descripcion?: string },
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, `/roles/${id}`, {
      method: 'PUT',
      body: datos,
      autorizacion,
    });
  }

  @Roles('ADMIN')
  @Put(':id/inactivar')
  async inactivar(@Param('id') id: string, @Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/roles/${id}/inactivar`, {
      method: 'PUT',
      autorizacion,
    });
  }
}