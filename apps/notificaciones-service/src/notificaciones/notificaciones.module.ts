/* Copyright NetAndes Telecom 2026 — Notificaciones Module */

import { Module } from '@nestjs/common';
import { AwsDemoModule } from '../aws/aws-demo.module.js';
import { NotificacionesService } from './notificaciones.service.js';
import { NotificacionesController } from './notificaciones.controller.js';

@Module({
  imports: [AwsDemoModule],
  providers: [NotificacionesService],
  controllers: [NotificacionesController],
  exports: [NotificacionesService],
})
export class NotificacionesModule {}