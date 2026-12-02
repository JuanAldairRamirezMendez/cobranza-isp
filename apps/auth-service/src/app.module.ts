/* Copyright NetAndes Telecom 2026 — Auth Service App Module */

import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaludModule } from './salud/salud.module.js';
import { AuthModule } from './auth/auth.module.js';
import { RolesModule } from './roles/roles.module.js';

@Module({
  imports: [ConfigModule, PrismaModule, SaludModule, AuthModule, RolesModule],
})
export class AppModule {}
