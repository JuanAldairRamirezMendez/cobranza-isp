/* Copyright NetAndes Telecom 2026 — Seguridad Module */

import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { SeguridadService } from './seguridad.service.js';
import { SeguridadController } from './seguridad.controller.js';
import { JwtStrategy } from './jwt.strategy.js';
import { RolModule } from '../roles/roles.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '../config/config.service.js';
import { ConfigModule } from '../config/config.module.js';

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.obtener('JWT_SECRET'),
        signOptions: { expiresIn: '1h' },
      }),
    }),
    RolModule,
  ],
  controllers: [SeguridadController],
  providers: [SeguridadService, JwtStrategy, PrismaService],
  exports: [SeguridadService],
})
export class SeguridadModule {}