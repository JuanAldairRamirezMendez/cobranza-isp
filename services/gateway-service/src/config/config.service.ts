/* Copyright NetAndes Telecom 2026 — Gateway Config Service */

import { Injectable } from '@nestjs/common';

const LONGITUD_MINIMA_SECRETO = 32;

@Injectable()
export class ConfigService {
  private readonly config: Record<string, string> = {};

  constructor() {
    const esTest = process.env.NODE_ENV === 'test';
    
    const secreto = process.env.JWT_SECRET;
    if (!esTest && (!secreto || secreto.length < LONGITUD_MINIMA_SECRETO)) {
      throw new Error(
        `JWT_SECRET es obligatorio y debe tener al menos ${LONGITUD_MINIMA_SECRETO} caracteres. ` +
          'Configure la variable de entorno (genere uno con: openssl rand -base64 32).',
      );
    }
    this.config['JWT_SECRET'] = secreto || (esTest ? 'clave_de_pruebas_jwt_minimo_32_caracteres_000' : '');
    this.config['JWT_EXPIRES_IN'] = process.env.JWT_EXPIRES_IN || '1h';

    // URLs internas de los microservicios (en Docker Compose usan nombres de servicio)
    this.config['AUTH_SERVICE_URL'] = process.env.AUTH_SERVICE_URL || 'http://127.0.0.1:3002';
    this.config['CLIENTES_SERVICE_URL'] = process.env.CLIENTES_SERVICE_URL || 'http://127.0.0.1:3001';
    this.config['COBRANZA_SERVICE_URL'] = process.env.COBRANZA_SERVICE_URL || 'http://127.0.0.1:3005';
    this.config['NOTIFICACIONES_SERVICE_URL'] = process.env.NOTIFICACIONES_SERVICE_URL || 'http://127.0.0.1:3003';

    // Correlation-ID: valor por defecto para el gateway
    this.config['CORRELATION_ID'] = process.env.CORRELATION_ID || 'gateway-default-corr';

    // Token interno para rutas /interno entre servicios
    const tokenInterno = process.env.INTERNO_TOKEN;
    if (!esTest && (!tokenInterno || tokenInterno.length < 32)) {
      throw new Error(
        'INTERNO_TOKEN es obligatorio y debe tener al menos 32 caracteres.',
      );
    }
    this.config['INTERNO_TOKEN'] = tokenInterno || (esTest ? 'token-interno-de-pruebas-de-32-caracteres' : '');
  }

  obtener(clave: string): string {
    const valor = this.config[clave];
    if (valor === undefined) {
      throw new Error(`Configuración no encontrada: ${clave}`);
    }
    return valor;
  }
}