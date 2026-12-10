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
  Headers,
  Inject,
  Req,
  Res,
} from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import type { Request, Response } from 'express';

const BASE = 'AUTH_SERVICE_URL';
const COOKIE_SESION = 'netandes_token';

function fijarCookieSesion(res: Response, req: Request | undefined, token: string): void {
  const esHttps = req?.secure || req?.headers['x-forwarded-proto'] === 'https';
  res.cookie(COOKIE_SESION, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(esHttps),
    path: '/',
    maxAge: 3600 * 1000,
  });
}

@Controller('auth')
export class AuthGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body() cuerpo: { correo: string; contrasena: string; codigoMfa?: string },
    @Headers('authorization') autorizacion: string | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const resp = (await this.proxy.solicitar(BASE, '/auth/login', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    })) as { acceso?: string; requiereMfa?: boolean };
    if (resp?.acceso) {
      fijarCookieSesion(res, req, resp.acceso);
    }
    return resp;
  }

  @Public()
  @Post('registro')
  @HttpCode(201)
  async registro(
    @Body() cuerpo: { nombre: string; correo: string; contrasena: string },
    @Headers('authorization') autorizacion: string | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const resp = (await this.proxy.solicitar(BASE, '/auth/registro', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    })) as { acceso?: string };
    if (resp?.acceso) {
      fijarCookieSesion(res, req, resp.acceso);
    }
    return resp;
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const esHttps = req?.secure || req?.headers['x-forwarded-proto'] === 'https';
    res.clearCookie(COOKIE_SESION, {
      httpOnly: true,
      sameSite: 'lax',
      secure: Boolean(esHttps),
      path: '/',
    });
    return { ok: true };
  }

  @Post('mfa/configurar')
  @HttpCode(200)
  async configurarMfa(@Headers('authorization') autorizacion?: string, @Req() req?: Request) {
    return this.proxy.solicitar(BASE, '/auth/mfa/configurar', {
      method: 'POST',
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Post('mfa/activar')
  @HttpCode(200)
  async activarMfa(
    @Body() cuerpo: { codigo: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/auth/mfa/activar', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Post('mfa/desactivar')
  @HttpCode(200)
  async desactivarMfa(
    @Body() cuerpo: { codigo: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/auth/mfa/desactivar', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Get('perfil')
  async obtenerPerfil(
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/auth/perfil', { autorizacion, correlationId: req?.correlationId });
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refrescar(
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/auth/refresh', {
      method: 'POST',
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  /** Gestión de usuarios por ADMIN (auth-service). */
  @Roles('ADMIN')
  @Post('usuarios')
  @HttpCode(201)
  async crearUsuario(
    @Body() cuerpo: { correo: string; contrasena: string; rol: unknown; nombre?: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/auth/usuarios', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN')
  @Get('usuarios')
  async listarUsuarios(
    @Query('page') page?: string,
    @Query('itemsPorPagina') itemsPorPagina?: string,
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    const query = new URLSearchParams();
    if (page !== undefined) query.set('page', page);
    if (itemsPorPagina !== undefined) query.set('itemsPorPagina', itemsPorPagina);
    const suffix = query.size > 0 ? `?${query.toString()}` : '';
    return this.proxy.solicitar(BASE, `/auth/usuarios${suffix}`, {
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Roles('ADMIN')
  @Put('usuarios/:id/contrasena')
  async redefinirContrasena(
    @Param('id') id: string,
    @Body() cuerpo: { contrasena: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, `/auth/usuarios/${id}/contrasena`, {
      method: 'PUT',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  /** El usuario cambia su propia contraseña. */
  @Put('contrasena')
  async cambiarContrasena(
    @Body() cuerpo: { actual: string; nueva: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/auth/contrasena', {
      method: 'PUT',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  /** Recuperación de contraseña (flujo público, sin verificación de existencia). */
  @Public()
  @Post('recuperar-contrasena')
  @HttpCode(200)
  async recuperarContrasena(
    @Body() cuerpo: { correo: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/auth/recuperar-contrasena', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }

  @Public()
  @Post('definir-contrasena')
  @HttpCode(200)
  async definirContrasena(
    @Body() cuerpo: { token: string; contrasena: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/auth/definir-contrasena', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }
}

@Controller('roles')
export class RolesGatewayController {
  constructor(@Inject(ProxyHttpService) private readonly proxy: ProxyHttpService) {}

  @Roles('ADMIN')
  @Get()
  async listar(
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/roles', { autorizacion, correlationId: req?.correlationId });
  }

  @Roles('ADMIN')
  @Post()
  @HttpCode(201)
  async crear(
    @Body() cuerpo: { nombre: string; descripcion?: string },
    @Headers('authorization') autorizacion?: string,
    @Req() req?: Request,
  ) {
    return this.proxy.solicitar(BASE, '/roles', {
      method: 'POST',
      body: cuerpo,
      autorizacion,
      correlationId: req?.correlationId,
    });
  }
}
