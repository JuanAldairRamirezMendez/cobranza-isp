/* Copyright NetAndes Telecom 2026 — Correlation ID Middleware para NestJS */

import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * Middleware que inyecta un correlation-id en cada petición HTTP.
 * Si ya existe en los headers (propagado desde el cliente o gateway),
 * lo reutiliza; de lo contrario, genera uno nuevo.
 * Propaga el correlation-id al response header para que el cliente lo pueda rastrear.
 */
@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    let correlationId = req.headers['x-correlation-id'] as string | undefined;

    // Si no viene en los headers, generar uno nuevo
    if (!correlationId) {
      correlationId = `corr-${Date.now()}-${Math.random().toString(36).substr(2, 8)}`;
    }

    // Lo establecemos en los objetos de request/respuesta
    req.correlationId = correlationId;
    res.setHeader('x-correlation-id', correlationId);

    // Lo pasamos al ProxyHttpService via variable de entorno temporal (para el proxy fetch)
    process.env.CORRELATION_ID = correlationId;

    next();
  }
}

// Declaración de módulo para extender Request
declare global {
  namespace Express {
    interface Request {
      correlationId?: string;
    }
  }
}