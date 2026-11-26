/* Copyright NetAndes Telecom 2026 — Testing Support */

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

export async function createTestApp() {
  const app = await NestFactory.create(AppModule);
  return app;
}
