/* Copyright NetAndes Telecom 2026 — Módulo de utilidades compartidas */

import { Global, Module } from '@nestjs/common';
import { ProxyHttpService } from './proxy-http.service.js';
import { CopiaLocalService } from './copia-local.service.js';

@Global()
@Module({
  providers: [ProxyHttpService, CopiaLocalService],
  exports: [ProxyHttpService, CopiaLocalService],
})
export class ComunModule {}
