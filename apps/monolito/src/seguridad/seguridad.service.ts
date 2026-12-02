/* Copyright NetAndes Telecom 2026 — Cliente HTTP del auth-service (proxy temporal) */

import { HttpException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '../config/config.service.js';

type RespuestaLogin = { acceso: string };

/**
 * Proxy temporal hacia auth-service. Se elimina en M5, cuando el gateway enrute
 * /auth y /roles directamente al servicio. Mantiene el contrato público actual
 * del monolito para no romper a los clientes durante la migración.
 */
@Injectable()
export class SeguridadService {
  constructor(private readonly config: ConfigService) {}

  private baseUrl(): string {
    return this.config.obtener('AUTH_SERVICE_URL').replace(/\/+$/, '');
  }

  private async solicitar<T>(ruta: string, init: RequestInit): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');

    let respuesta: Response;
    try {
      respuesta = await fetch(`${this.baseUrl()}${ruta}`, {
        ...init,
        signal: AbortSignal.timeout(5000),
        headers,
      });
    } catch {
      throw new ServiceUnavailableException('El servicio de autenticación no está disponible');
    }

    const texto = await respuesta.text();
    let cuerpo: unknown = {};
    if (texto) {
      try {
        cuerpo = JSON.parse(texto);
      } catch {
        cuerpo = { message: texto };
      }
    }

    if (!respuesta.ok) {
      const mensaje = (cuerpo as { message?: unknown })?.message ?? 'Error del servicio de autenticación';
      throw new HttpException({ statusCode: respuesta.status, message: mensaje }, respuesta.status);
    }

    return cuerpo as T;
  }

  async iniciarSesion(correo: string, contrasena: string): Promise<RespuestaLogin> {
    return this.solicitar<RespuestaLogin>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ correo, contrasena }),
    });
  }

  async cambiarRol(id: number, rol: unknown, autorizacion?: string) {
    return this.solicitar(`/auth/usuario/${id}/rol`, {
      method: 'PUT',
      body: JSON.stringify({ rol }),
      headers: autorizacion ? { authorization: autorizacion } : undefined,
    });
  }

  async listarRoles(autorizacion?: string) {
    return this.solicitar<unknown>('/roles', {
      method: 'GET',
      headers: autorizacion ? { authorization: autorizacion } : undefined,
    });
  }

  async crearRol(nombre: unknown, autorizacion?: string) {
    return this.solicitar<unknown>('/roles', {
      method: 'POST',
      body: JSON.stringify({ nombre }),
      headers: autorizacion ? { authorization: autorizacion } : undefined,
    });
  }
}
