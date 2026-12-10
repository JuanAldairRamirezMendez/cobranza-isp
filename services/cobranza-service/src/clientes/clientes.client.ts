/* Copyright NetAndes Telecom 2026 — Cliente de consultas a clientes-service */

import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '../config/config.service.js';

export type FichaContrato = {
  contratoId: number;
  estado: string;
  diaVencimiento: number;
  plan: { id: number; nombre: string; precioMensual: string };
  cliente: { id: number; nombres: string; documento: string; correo: string; telefono: string };
};

/**
 * Cobranza es autónoma para generar cobros (usa su copia local de contratos).
 * Solo consulta a clientes-service para enriquecer los listados con nombre de
 * plan y datos del cliente. Si el servicio no responde, el listado se devuelve
 * con esos datos en null en lugar de fallar.
 */
@Injectable()
export class ClientesClient {
  private readonly logger = new Logger(ClientesClient.name);
  private readonly base: string;
  private readonly token: string;

  constructor(config: ConfigService) {
    this.base = config.obtener('CLIENTES_SERVICE_URL').replace(/\/+$/, '');
    this.token = config.obtener('INTERNO_TOKEN');
  }

  async fichas(ids: number[]): Promise<Map<number, FichaContrato>> {
    const unicos = [...new Set(ids)];
    const resultados = await Promise.all(unicos.map(async (id) => [id, await this.ficha(id)] as const));
    const mapa = new Map<number, FichaContrato>();
    for (const [id, ficha] of resultados) {
      if (ficha) {
        mapa.set(id, ficha);
      }
    }
    return mapa;
  }

  async ficha(id: number): Promise<FichaContrato | null> {
    if (!this.token) {
      return null;
    }
    try {
      const respuesta = await fetch(`${this.base}/interno/contratos/${id}/ficha`, {
        headers: { 'x-interno-token': this.token },
        signal: AbortSignal.timeout(1500),
      });
      if (!respuesta.ok) {
        return null;
      }
      return (await respuesta.json()) as FichaContrato;
    } catch (error) {
      this.logger.debug(
        `No se pudo obtener la ficha del contrato ${id}: ${
          error instanceof Error ? error.message : 'desconocido'
        }`,
      );
      return null;
    }
  }
}
