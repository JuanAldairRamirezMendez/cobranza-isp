/* Copyright NetAndes Telecom 2026 — Cliente HTTP genérico para el Gateway */

import { HttpException, Injectable, ServiceUnavailableException, Inject } from '@nestjs/common';
import { ConfigService } from '../config/config.service.js';

/**
 * Proxy HTTP desde el Gateway hacia los microservicios.
 * Propaga el status y el mensaje del servicio destino y convierte una caída en 503.
 * Reenvía el header Authorization recibido del cliente.
 * Propaga correlation-id si existe en la petición entrante.
 * Incluye timeout y reintentos con backoff exponencial.
 */
@Injectable()
export class ProxyHttpService {
  private readonly maxRetries = 2;
  private readonly baseDelayMs = 100;

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async solicitar<T>(
    variableUrl: string,
    ruta: string,
    opciones: { method?: string; body?: unknown; autorizacion?: string; correlationId?: string } = {},
  ): Promise<T> {
    const base = this.config.obtener(variableUrl).replace(/\/+$/, '');
    const headers = new Headers();

    // Correlation-ID: propagar si existe
    if (opciones.correlationId) {
      headers.set('x-correlation-id', opciones.correlationId);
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

    let ultimoError: Error | null = null;

    for (let intento = 0; intento <= this.maxRetries; intento++) {
      try {
        const respuesta = await fetch(`${base}${ruta}`, {
          method: opciones.method ?? 'GET',
          body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
          headers,
          signal: AbortSignal.timeout(5000),
        });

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
          // No reintentar en errores 4xx (excepto 429 Too Many Requests)
          if (respuesta.status >= 400 && respuesta.status < 500 && respuesta.status !== 429) {
            const mensaje = (cuerpo as { message?: unknown })?.message ?? 'Error del servicio';
            throw new HttpException({ statusCode: respuesta.status, message: mensaje }, respuesta.status);
          }
          // Para 5xx y 429, lanzar error para que se reintente
          throw new HttpException(
            { statusCode: respuesta.status, message: (cuerpo as { message?: unknown })?.message ?? 'Error del servicio' },
            respuesta.status,
          );
        }

        return cuerpo as T;
      } catch (error) {
        ultimoError = error as Error;

        // Si es el último intento, lanzar error
        if (intento === this.maxRetries) {
          break;
        }

        // No reintentar en errores 4xx del HttpException (excepto 429)
        if (error instanceof HttpException) {
          const status = error.getStatus();
          if (status >= 400 && status < 500 && status !== 429) {
            throw error;
          }
        }

        // Backoff exponencial: 100ms, 200ms, 400ms...
        const delay = this.baseDelayMs * Math.pow(2, intento);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw new ServiceUnavailableException(
      `El servicio de ${variableUrl} no está disponible tras ${this.maxRetries + 1} intentos: ${ultimoError?.message}`,
    );
  }
}