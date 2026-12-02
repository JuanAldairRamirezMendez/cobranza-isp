/* Copyright NetAndes Telecom 2026 — Auth Gateway Controller */

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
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

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refrescar(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/auth/refresh', {
      method: 'POST',
      autorizacion,
    });
  }
}

@Controller('roles')
export class RolesGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN')
  @Get()
  async listar(@Headers('authorization') autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/roles', { autorizacion });
  }

  @Roles('ADMIN')
  @Post()
  @HttpCode(201)
  async crear(
    @Body() cuerpo: { nombre: string; descripcion?: string },
    @Headers('authorization') autorizacion?: string,
  ) {
    return this.proxy.solicitar(BASE, '/roles', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
    });
  }
}
