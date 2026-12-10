/* Copyright NetAndes Telecom 2026 — Gateway Main */

import { NestFactory } from '@nestjs/core';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const expressApp = app.getHttpAdapter().getInstance() as { disable?: (s: string) => void };
  expressApp.disable?.('x-powered-by');

  const origenesPermitidos = (
    process.env.CORS_ORIGINS ??
    process.env.FRONTEND_URL ??
    'http://localhost:8443,http://127.0.0.1:8443'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origenesPermitidos,
    credentials: true,
  });

  // Traduce la cookie HttpOnly `netandes_token` a cabecera Authorization
  // para que todos los guards y microservicios reciban el JWT Bearer.
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (!req.headers.authorization && req.headers.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)netandes_token=([^;]+)/);
      if (match?.[1]) {
        req.headers.authorization = `Bearer ${decodeURIComponent(match[1])}`;
      }
    }
    next();
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`API Gateway ejecutándose en puerto ${port}`);
}
void bootstrap();