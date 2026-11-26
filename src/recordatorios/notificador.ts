/* Copyright NetAndes Telecom 2026 — Notificador intercambiable */

import { Injectable, Logger } from '@nestjs/common';

export type ResultadoEnvio = 'ENVIADO' | 'SIMULADO' | 'FALLIDO';

/** Abstracción del envío de correos. Permite cambiar el proveedor sin tocar la lógica de recordatorios. */
export interface Notificador {
  enviar(destino: string, asunto: string, cuerpo: string): Promise<ResultadoEnvio>;
}

export const NOTIFICADOR = Symbol('NOTIFICADOR');

/**
 * Implementación simulada por defecto: no envía nada, solo registra en consola.
 * No registra el correo del cliente (dato personal, Ley 29733): solo el asunto.
 */
@Injectable()
export class NotificadorSimulado implements Notificador {
  private readonly registro = new Logger('NotificadorSimulado');

  async enviar(_destino: string, asunto: string, _cuerpo: string): Promise<ResultadoEnvio> {
    this.registro.log(`Correo simulado (no enviado): ${asunto}`);
    return 'SIMULADO';
  }
}