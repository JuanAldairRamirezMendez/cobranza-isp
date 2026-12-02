/* Copyright NetAndes Telecom 2026 — Gateway Comun Module */

import { Module, Global } from '@nestjs/common';
import { ProxyHttpService } from './proxy-http.service.js';

@Global()
@Module({
  providers: [ProxyHttpService],
  exports: [ProxyHttpService],
})
export class ComunModule {}