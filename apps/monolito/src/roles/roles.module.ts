/* Copyright NetAndes Telecom 2026 — Roles Module */

import { Module } from '@nestjs/common';
import { RolService } from './rol.service.js';
import { RolController } from './rol.controller.js';
import { SeguridadModule } from '../seguridad/seguridad.module.js';

@Module({
  imports: [SeguridadModule],
  controllers: [RolController],
  providers: [RolService],
})
export class RolModule {}
