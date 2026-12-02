/* Copyright NetAndes Telecom 2026 — Auth Module (gateway) */

import { Module } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { ConfigModule } from '../config/config.module.js';
import { ComunModule } from '../comun/comun.module.js';
import { JwtStrategy } from './jwt.strategy.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolGuard } from './rol.guard.js';

@Module({
  imports: [ConfigModule, ComunModule],
  providers: [
    Reflector,
    JwtStrategy,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolGuard },
  ],
})
export class AuthModule {}
