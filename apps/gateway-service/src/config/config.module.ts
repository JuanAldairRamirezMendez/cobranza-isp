/* Copyright NetAndes Telecom 2026 — Gateway Config Module */

import { Module, Global } from '@nestjs/common';
import { ConfigService } from './config.service.js';

@Global()
@Module({
  providers: [ConfigService],
  exports: [ConfigService],
})
export class ConfigModule {}