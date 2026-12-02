/* Copyright NetAndes Telecom 2026 — Config Service */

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
    // URL interna del auth-service. El monolito solo la usa como proxy temporal
    // de /auth y /roles hasta que el gateway (M5) enrute esas rutas.
    this.config['AUTH_SERVICE_URL'] = process.env.AUTH_SERVICE_URL || 'http://127.0.0.1:3002';
    // URL interna de clientes-service (M3): proxy temporal de /planes, /clientes
    // y /contratos. Se elimina al enrutar por el gateway (M5).
    this.config['CLIENTES_SERVICE_URL'] = process.env.CLIENTES_SERVICE_URL || 'http://127.0.0.1:3001';
    // M4: cobros, pagos y recordatorios viven en cobranza-service; el listado de
    // recordatorios en notificaciones-service. Ambos proxies son temporales (M5).
    this.config['COBRANZA_SERVICE_URL'] = process.env.COBRANZA_SERVICE_URL || 'http://127.0.0.1:3005';
    this.config['NOTIFICACIONES_SERVICE_URL'] =
      process.env.NOTIFICACIONES_SERVICE_URL || 'http://127.0.0.1:3003';
  }

  obtener(key: string): string {
    return this.config[key] || '';
  }
}