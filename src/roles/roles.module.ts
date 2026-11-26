/* Copyright NetAndes Telecom 2026 — Roles Module */

import { Module } from '@nestjs/common';
import { RolUsuario } from '../generated/prisma/client.js';
import { RolService } from './rol.service.js';
import { RolController } from './rol.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Module({
  controllers: [RolController],
  providers: [RolService, {
    provide: PrismaService,
    useClass: PrismaService,
  }],
  exports: [RolService],
})
export class RolModule {}