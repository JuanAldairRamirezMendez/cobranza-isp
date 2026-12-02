/* Copyright NetAndes Telecom 2026 — Contratos (proxy temporal a clientes-service) */

import { Injectable } from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { CopiaLocalService } from '../comun/copia-local.service.js';

export enum EnumEstadoContrato {
  ACTIVO = 'ACTIVO',
  SUSPENDIDO = 'SUSPENDIDO',
  CANCELADO = 'CANCELADO',
}

export type ContratoConPlanYCliente = {
  id: number;
  clienteId: number;
  planId: number;
  fechaAlta: Date;
  diaVencimiento: number;
  estado: EnumEstadoContrato;
  cliente: { id: number; nombres: string };
  plan: { id: number; nombre: string } | null;
};

export type ContratoCreateInput = {
  clienteId: number;
  planId: number;
  diaVencimiento: number;
};

const BASE = 'CLIENTES_SERVICE_URL';

@Injectable()
export class ContratosService {
  constructor(
    private readonly proxy: ProxyHttpService,
    private readonly copia: CopiaLocalService,
  ) {}

  async crear(datos: ContratoCreateInput, autorizacion?: string): Promise<ContratoConPlanYCliente> {
    const contrato = await this.proxy.solicitar<ContratoConPlanYCliente>(BASE, '/contratos', {
      method: 'POST',
      body: datos,
      autorizacion,
    });
    await this.copia.espejarContrato(contrato);
    return contrato;
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    filtros?: { estado?: EnumEstadoContrato },
    autorizacion?: string,
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: ContratoConPlanYCliente[] }> {
    const query = new URLSearchParams({ page: String(page), itemsPorPagina: String(itemsPorPagina) });
    if (filtros?.estado) {
      query.set('estado', filtros.estado);
    }
    return this.proxy.solicitar(BASE, `/contratos?${query}`, { autorizacion });
  }

  async uno(id: number, autorizacion?: string): Promise<ContratoConPlanYCliente> {
    return this.proxy.solicitar(BASE, `/contratos/${id}`, { autorizacion });
  }

  async suspender(id: number, autorizacion?: string): Promise<ContratoConPlanYCliente> {
    const contrato = await this.proxy.solicitar<ContratoConPlanYCliente>(BASE, `/contratos/${id}/suspender`, {
      method: 'PUT',
      autorizacion,
    });
    await this.copia.espejarContrato(contrato);
    return contrato;
  }

  async cambiarEstado(
    id: number,
    nuevoEstado: EnumEstadoContrato,
    autorizacion?: string,
  ): Promise<ContratoConPlanYCliente> {
    const contrato = await this.proxy.solicitar<ContratoConPlanYCliente>(
      BASE,
      `/contratos/${id}/cambiar-estado/${nuevoEstado}`,
      { method: 'PUT', autorizacion },
    );
    await this.copia.espejarContrato(contrato);
    return contrato;
  }

  async contarPorEstado(autorizacion?: string): Promise<{
    ACTIVO: number;
    SUSPENDIDO: number;
    CANCELADO: number;
    total: number;
  }> {
    return this.proxy.solicitar(BASE, '/contratos/resumen', { autorizacion });
  }
}
