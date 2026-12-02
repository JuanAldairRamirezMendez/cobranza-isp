/* Copyright NetAndes Telecom 2026 — Seguridad Module */

import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { SeguridadService } from './seguridad.service.js';
import { SeguridadController } from './seguridad.controller.js';
import { JwtStrategy } from './jwt.strategy.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolGuard } from './rol.guard.js';
import { ConfigModule } from '../config/config.module.js';

@Module({
  imports: [ConfigModule, PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [SeguridadController],
  providers: [
    SeguridadService,
    JwtStrategy,
    // Guard global: protege todo por defecto; @Public() abre rutas concretas.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Autorización por rol: actúa sobre rutas con @Roles(...).
    { provide: APP_GUARD, useClass: RolGuard },
  ],
  exports: [SeguridadService],
})
export class SeguridadModule {}
