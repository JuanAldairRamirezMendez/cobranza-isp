/* Copyright NetAndes Telecom 2026 — Config Service (clientes-service) */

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
    // Token compartido para las rutas /interno (consultas servicio a servicio).
    // Sin valor, dichas rutas quedan cerradas.
    this.config['INTERNO_TOKEN'] = process.env.INTERNO_TOKEN || '';
  }

  obtener(key: string): string {
    return this.config[key] || '';
  }
}
