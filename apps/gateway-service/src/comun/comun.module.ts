/* Copyright NetAndes Telecom 2026 — Módulo Común del Gateway */

import { Module } from '@nestjs/common';
import { ProxyHttpService } from './proxy-http.service.js';
import { ConfigModule } from '../config/config.module.js';

@Module({
  imports: [ConfigModule],
  providers: [ProxyHttpService],
  exports: [ProxyHttpService],
})
export class ComunModule {}
