/* Copyright NetAndes Telecom 2026 — Auth Module */

import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, type JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtStrategy } from './jwt.strategy.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolGuard } from './rol.guard.js';
import { ConfigModule } from '../config/config.module.js';
import { ConfigService } from '../config/config.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.obtener('JWT_SECRET'),
        signOptions: { expiresIn: config.obtener('JWT_EXPIRES_IN') } as JwtSignOptions,
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    // Guard global: protege todo por defecto; @Public() abre rutas concretas.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Autorización por rol: actúa sobre rutas con @Roles(...).
    { provide: APP_GUARD, useClass: RolGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
