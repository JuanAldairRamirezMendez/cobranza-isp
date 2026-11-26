/* Copyright NetAndes Telecom 2026 — Roles Module */

import { Module } from '@nestjs/common';
import { RolService } from './rol.service.js';
import { RolController } from './rol.controller.js';

@Module({
  controllers: [RolController],
  providers: [RolService],
  exports: [RolService],
})
export class RolModule {}