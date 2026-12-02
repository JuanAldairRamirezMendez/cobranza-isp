/* Copyright NetAndes Telecom 2026 — Planes (proxy temporal a clientes-service) */

import { Injectable } from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { CopiaLocalService } from '../comun/copia-local.service.js';

export type PlanConContratos = {
  id: number;
  nombre: string;
  velocidadMbps: number;
  precioMensual: string;
  activo: boolean;
  creadoEn: Date;
  actualizadoEn: Date;
};

export type PlanCreateInput = {
  nombre: string;
  velocidadMbps: number;
  precioMensual: string | number;
};

export type PlanUpdateInput = Partial<Omit<PlanConContratos, 'id'>>;

/**
 * Desde M3 los planes viven en clientes-service. El monolito conserva estas
 * rutas como proxy para no romper a los clientes y espeja lo escrito en su base
 * local mientras sigue siendo dueño de cobros (hasta M4).
 */
@Injectable()
export class PlanesService {
  private readonly base = 'CLIENTES_SERVICE_URL';

  constructor(
    private readonly proxy: ProxyHttpService,
    private readonly copia: CopiaLocalService,
  ) {}

  async crear(datos: PlanCreateInput, autorizacion?: string): Promise<PlanConContratos> {
    const plan = await this.proxy.solicitar<PlanConContratos>(this.base, '/planes', {
      method: 'POST',
      body: datos,
      autorizacion,
    });
    await this.copia.espejarPlan(plan);
    return plan;
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    autorizacion?: string,
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: PlanConContratos[] }> {
    const query = new URLSearchParams({ page: String(page), itemsPorPagina: String(itemsPorPagina) });
    return this.proxy.solicitar(this.base, `/planes?${query}`, { autorizacion });
  }

  async uno(id: number, autorizacion?: string): Promise<PlanConContratos> {
    return this.proxy.solicitar(this.base, `/planes/${id}`, { autorizacion });
  }

  async actualizar(id: number, datos: PlanUpdateInput, autorizacion?: string): Promise<PlanConContratos> {
    const plan = await this.proxy.solicitar<PlanConContratos>(this.base, `/planes/${id}`, {
      method: 'PUT',
      body: datos,
      autorizacion,
    });
    await this.copia.espejarPlan(plan);
    return plan;
  }

  async inactivar(id: number, autorizacion?: string): Promise<PlanConContratos> {
    const plan = await this.proxy.solicitar<PlanConContratos>(this.base, `/planes/${id}/inactivar`, {
      method: 'PUT',
      autorizacion,
    });
    await this.copia.espejarPlan(plan);
    return plan;
  }

  async contarPorEstado(autorizacion?: string): Promise<{ activo: number; inactivo: number; total: number }> {
    return this.proxy.solicitar(this.base, '/planes/resumen', { autorizacion });
  }
}
