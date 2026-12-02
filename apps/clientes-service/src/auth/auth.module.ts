/* Copyright NetAndes Telecom 2026 — Auth Module (guards globales) */

import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './jwt.strategy.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolGuard } from './rol.guard.js';
import { TokenInternoGuard } from './token-interno.guard.js';

@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
  providers: [
    JwtStrategy,
    TokenInternoGuard,
    // Guard global: todo cerrado por defecto; @Public() abre rutas concretas.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolGuard },
  ],
  exports: [TokenInternoGuard],
})
export class AuthModule {}
