/* Copyright NetAndes Telecom 2026 — Recordatorios Module */

import { Module } from '@nestjs/common';
import { RecordatoriosController } from './recordatorios.controller.js';
import { RecordatoriosService } from './recordatorios.service.js';
import { NOTIFICADOR, NotificadorSimulado } from './notificador.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [RecordatoriosController],
  providers: [RecordatoriosService, { provide: NOTIFICADOR, useClass: NotificadorSimulado }],
  exports: [RecordatoriosService],
})
export class RecordatoriosModule {}