/* Copyright NetAndes Telecom 2026 — Cliente HTTP genérico con timeout y correlation-id */

import { HttpException, Injectable, ServiceUnavailableException, Inject } from '@nestjs/common';
import { ConfigService } from './config/config.service.js';

@Injectable()
export class ProxyHttpService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  async solicitar<T>(
    variableUrl: string,
    ruta: string,
    opciones: { method?: string; body?: unknown; autorizacion?: string; correlationId?: string } = {},
  ): Promise<T> {
    const base = this.config.obtener(variableUrl).replace(/\/+$/, '');
    const headers = new Headers();

    // Correlation-ID: propagar desde el middleware (via opciones) o desde config
    const correlationId = opciones.correlationId || this.config.obtener('CORRELATION_ID');
    if (correlationId) {
      headers.set('x-correlation-id', correlationId);
    }

    if (opciones.body !== undefined) {
      headers.set('content-type', 'application/json');
    }
    if (opciones.autorizacion) {
      headers.set('authorization', opciones.autorizacion);
    }

    // Reenviar INTERNO_TOKEN para rutas internas si es necesario
    const tokenInterno = this.config.obtener('INTERNO_TOKEN');
    headers.set('x-interno-token', tokenInterno);

    let respuesta: Response;
    const timeoutMs = 5000; // 5 segundos de timeout

    try {
      respuesta = await fetch(`${base}${ruta}`, {
        method: opciones.method ?? 'GET',
        body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
        headers,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error: any) {
      throw new ServiceUnavailableException(
        `El servicio de ${variableUrl} no está disponible: ${error.message}`,
      );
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
      const mensaje = (cuerpo as { message?: unknown })?.message ?? 'Error del servicio';
      throw new HttpException({ statusCode: respuesta.status, message: mensaje }, respuesta.status);
    }

    return cuerpo as T;
  }
}