/* Copyright NetAndes Telecom 2026 — Interceptor global de auditoría (gateway) */

import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { tap } from 'rxjs';
import { AuditoriaService } from './auditoria.service.js';

type UsuarioReq = { correo?: string; rol?: string } | undefined;

/** Rutas que no se auditan (ruido de monitoreo y la propia lectura de bitácora). */
const RUTAS_IGNORADAS = new Set(['/health', '/ready', '/favicon.ico', '/auditoria']);

@Injectable()
export class AuditoriaInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditoriaInterceptor.name);

  constructor(private readonly auditoria: AuditoriaService) {}

  intercept(context: ExecutionContext, next: CallHandler): ReturnType<CallHandler['handle']> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request & { user?: UsuarioReq; correlationId?: string }>();
    const res = http.getResponse<Response>();

    const ruta = (req.originalUrl || req.url || '').split('?')[0];
    if (RUTAS_IGNORADAS.has(ruta)) {
      return next.handle();
    }

    const usuario = req.user?.correo ?? 'anonimo';
    const rol = req.user?.rol;
    const metodo = req.method;
    const ip = req.ip ?? (req.headers['x-forwarded-for'] as string | undefined);
    const correlationId = req.correlationId;

    const persistir = (estado: number): void => {
      void this.auditoria
        .registrar({ usuario, rol, metodo, ruta, estado, ip, correlationId })
        .catch((error: unknown) => {
          this.logger.warn(
            `No se pudo registrar auditoría ${metodo} ${ruta}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        });
    };

    return next.handle().pipe(
      tap({
        next: () => persistir(res.statusCode ?? 200),
        error: (error: { status?: number; statusCode?: number }) =>
          persistir(error?.status ?? error?.statusCode ?? 500),
      }),
    );
  }
}
