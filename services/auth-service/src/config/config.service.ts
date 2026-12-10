/* Copyright NetAndes Telecom 2026 — Config Service (auth-service) */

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
    // Base del panel web para construir el enlace de recuperación (sin barra final).
    // Se acepta FRONTED_URL (nombre con error tipográfico) por compatibilidad.
    this.config['FRONTEND_URL'] =
      process.env.FRONTEND_URL || process.env.FRONTED_URL || 'http://localhost:8443';
    this.config['RABBITMQ_URL'] = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
  }

  obtener(key: string): string {
    return this.config[key] || '';
  }
}
