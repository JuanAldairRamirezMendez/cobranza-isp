/* Copyright NetAndes Telecom 2026 — Cobranza ISP */
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule } from './config/config.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { SaludModule } from './salud/salud.module.js';
import { PlanesModule } from './planes/planes.module.js';
import { ClientesModule } from './clientes/client.module.js';
import { ContratosModule } from './contratos/contratos.module.js';
import { CobrosModule } from './cobros/cobros.module.js';
import { PagosModule } from './pagos/pagos.module.js';
import { SeguridadModule } from './seguridad/seguridad.module.js';
import { RolModule } from './roles/roles.module.js';
import { RecordatoriosModule } from './recordatorios/recordatorios.module.js';
import { EventosModule } from './eventos/eventos.module.js';
import { ComunModule } from './comun/comun.module.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ConfigModule,
    PrismaModule,
    SaludModule,
    PlanesModule,
    ClientesModule,
    ContratosModule,
    CobrosModule,
    PagosModule,
    SeguridadModule,
    RolModule,
    RecordatoriosModule,
    EventosModule,
    ComunModule,
  ],
})
export class AppModule {}
