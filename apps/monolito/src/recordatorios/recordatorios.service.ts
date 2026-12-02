/* Copyright NetAndes Telecom 2026 — Recordatorios (proxy temporal) */

import { Injectable } from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';

/**
 * La generación de recordatorios es una tarea programada de cobranza-service.
 * El listado lo mantiene notificaciones-service (dueño de las notificaciones).
 * El monolito solo reenvía hasta que el gateway (M5) enrute las rutas.
 */
@Injectable()
export class RecordatoriosService {
  constructor(private readonly proxy: ProxyHttpService) {}

  async generar(fecha: string | undefined, autorizacion?: string) {
    return this.proxy.solicitar('COBRANZA_SERVICE_URL', '/recordatorios/generar', {
      method: 'POST',
      body: fecha ? { fecha } : {},
      autorizacion,
    });
  }

  async listar() {
    return this.proxy.solicitar('NOTIFICACIONES_SERVICE_URL', '/notificaciones');
  }
}
