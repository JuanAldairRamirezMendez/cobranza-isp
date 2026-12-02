/* Copyright NetAndes Telecom 2026 — Pagos (proxy temporal a cobranza-service) */

import { Injectable } from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';

const BASE = 'COBRANZA_SERVICE_URL';

export type RegistrarPagoInput = {
  cobroId: number;
  monto: string;
  metodoPago: 'EFECTIVO' | 'TRANSFERENCIA' | 'YAPE' | 'PLIN' | 'TARJETA' | 'OTRO';
  referencia?: string;
  registradoPorId?: number;
};

/** Desde M4 los pagos viven en cobranza-service; aquí solo se reenvía la petición. */
@Injectable()
export class PagosService {
  constructor(private readonly proxy: ProxyHttpService) {}

  async registrar(datos: RegistrarPagoInput, autorizacion?: string) {
    return this.proxy.solicitar(BASE, '/pagos', { method: 'POST', body: datos, autorizacion });
  }

  async listarPorCobro(cobroId: number, autorizacion?: string) {
    return this.proxy.solicitar(BASE, `/pagos/cobro/${cobroId}`, { autorizacion });
  }
}
