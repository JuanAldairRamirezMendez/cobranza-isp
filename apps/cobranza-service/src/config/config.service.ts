/* Copyright NetAndes Telecom 2026 — Config Service (cobranza-service) */

import { Injectable } from '@nestjs/common';

const LONGITUD_MINIMA_SECRETO = 32;

@Injectable()
export class ConfigService {
  private readonly config: Record<string, string> = {};

  constructor() {
    const secreto = process.env.JWT_SECRET;
    if (!secreto || secreto.length < LONGITUD_MINIMA_SECRETO) {
      throw new Error(
        `JWT_SECRET es obligatorio y debe tener al menos ${LONGITUD_MINIMA_SECRETO} caracteres. ` +
          'Configure la variable de entorno (genere uno con: openssl rand -base64 32).',
      );
    }
    this.config['JWT_SECRET'] = secreto;
    this.config['JWT_EXPIRES_IN'] = process.env.JWT_EXPIRES_IN || '1h';
    // Consultas puntuales a clientes-service para enriquecer los listados.
    this.config['CLIENTES_SERVICE_URL'] = process.env.CLIENTES_SERVICE_URL || 'http://127.0.0.1:3001';
    this.config['INTERNO_TOKEN'] = process.env.INTERNO_TOKEN || '';
  }

  obtener(key: string): string {
    return this.config[key] || '';
  }
}
