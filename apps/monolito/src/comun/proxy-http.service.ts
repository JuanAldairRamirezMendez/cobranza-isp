/* Copyright NetAndes Telecom 2026 — Cliente HTTP genérico para servicios extraídos */

import { HttpException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '../config/config.service.js';

/**
 * Proxy HTTP temporal hacia los servicios ya extraídos (clientes en M3,
 * cobranza en M4). Se elimina cuando el gateway (M5) enrute directamente.
 * Propaga el status y el mensaje del servicio destino y convierte una caída en 503.
 */
@Injectable()
export class ProxyHttpService {
  constructor(private readonly config: ConfigService) {}

  async solicitar<T>(
    variableUrl: string,
    ruta: string,
    opciones: { method?: string; body?: unknown; autorizacion?: string } = {},
  ): Promise<T> {
    const base = this.config.obtener(variableUrl).replace(/\/+$/, '');
    const headers = new Headers();
    if (opciones.body !== undefined) {
      headers.set('content-type', 'application/json');
    }
    if (opciones.autorizacion) {
      headers.set('authorization', opciones.autorizacion);
    }

    let respuesta: Response;
    try {
      respuesta = await fetch(`${base}${ruta}`, {
        method: opciones.method ?? 'GET',
        body: opciones.body === undefined ? undefined : JSON.stringify(opciones.body),
        headers,
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new ServiceUnavailableException(`El servicio de ${variableUrl} no está disponible`);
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
