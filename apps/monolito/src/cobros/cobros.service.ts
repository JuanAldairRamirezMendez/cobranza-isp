/* Copyright NetAndes Telecom 2026 — Cobros (proxy temporal a cobranza-service) */

import { Injectable } from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';

const BASE = 'COBRANZA_SERVICE_URL';

/**
 * Desde M4 los cobros viven en cobranza-service. El monolito conserva las rutas
 * públicas como proxy para no romper a los clientes hasta que el gateway (M5)
 * enrute directamente. La lógica y los datos ya no están aquí.
 */
@Injectable()
export class CobrosService {
  constructor(private readonly proxy: ProxyHttpService) {}

  async generarMensual(datos: { periodo: string }, autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/cobros/generar', {
      method: 'POST',
      body: datos,
      autorizacion,
    });
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    filtros?: { estado?: string; periodo?: string; clienteId?: number },
    autorizacion?: string,
  ) {
    const query = new URLSearchParams({ page: String(page), itemsPorPagina: String(itemsPorPagina) });
    if (filtros?.estado) query.set('estado', filtros.estado);
    if (filtros?.periodo) query.set('periodo', filtros.periodo);
    if (filtros?.clienteId) query.set('clienteId', String(filtros.clienteId));
    return this.proxy.solicitar(BASE, `/cobros?${query}`, { autorizacion });
  }

  async uno(id: number, autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/cobros/${id}`, { autorizacion });
  }

  async contarPorEstado(autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/cobros/resumen', { autorizacion });
  }
}
