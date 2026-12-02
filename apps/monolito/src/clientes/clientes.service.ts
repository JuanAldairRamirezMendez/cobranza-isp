/* Copyright NetAndes Telecom 2026 — Clientes (proxy temporal a clientes-service) */

import { Injectable } from '@nestjs/common';
import { ProxyHttpService } from '../comun/proxy-http.service.js';
import { CopiaLocalService } from '../comun/copia-local.service.js';

export type ClienteConPlan = {
  id: number;
  tipoDocumento: 'DNI' | 'RUC' | 'CE';
  documento: string;
  nombres: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  consentimientoDatos?: boolean;
  activo: boolean;
  creadoEn: Date;
  actualizadoEn: Date;
};

export type ClienteCreateInput = {
  tipoDocumento: 'DNI' | 'RUC' | 'CE';
  documento: string;
  nombres: string;
  direccion?: string;
  telefono?: string;
  correo?: string;
  consentimientoDatos?: boolean;
};

export type ClienteUpdateInput = Partial<Omit<ClienteConPlan, 'id' | 'creadoEn' | 'actualizadoEn'>>;

const BASE = 'CLIENTES_SERVICE_URL';

@Injectable()
export class ClientesModuleService {
  constructor(
    private readonly proxy: ProxyHttpService,
    private readonly copia: CopiaLocalService,
  ) {}

  async crear(datos: ClienteCreateInput, autorizacion?: string): Promise<ClienteConPlan> {
    const cliente = await this.proxy.solicitar<ClienteConPlan>(BASE, '/clientes', {
      method: 'POST',
      body: datos,
      autorizacion,
    });
    await this.copia.espejarCliente(cliente);
    return cliente;
  }

  async listar(
    page = 0,
    itemsPorPagina = 20,
    autorizacion?: string,
  ): Promise<{ pagina: number; totalItems: number; itemsPorPagina: number; items: ClienteConPlan[] }> {
    const query = new URLSearchParams({ page: String(page), itemsPorPagina: String(itemsPorPagina) });
    return this.proxy.solicitar(BASE, `/clientes?${query}`, { autorizacion });
  }

  async uno(id: number, autorizacion?: string): Promise<ClienteConPlan> {
    return this.proxy.solicitar(BASE, `/clientes/${id}`, { autorizacion });
  }

  async actualizar(id: number, datos: ClienteUpdateInput, autorizacion?: string): Promise<ClienteConPlan> {
    const cliente = await this.proxy.solicitar<ClienteConPlan>(BASE, `/clientes/${id}`, {
      method: 'PUT',
      body: datos,
      autorizacion,
    });
    await this.copia.espejarCliente(cliente);
    return cliente;
  }

  async inactivar(id: number, autorizacion?: string): Promise<ClienteConPlan> {
    const cliente = await this.proxy.solicitar<ClienteConPlan>(BASE, `/clientes/${id}/inactivar`, {
      method: 'PUT',
      autorizacion,
    });
    await this.copia.espejarCliente(cliente);
    return cliente;
  }
}
