/* Copyright NetAndes Telecom 2026 — Clientes Module (cliente HTTP) */

import { Module } from '@nestjs/common';
import { ClientesClient } from './clientes.client.js';

@Module({
  providers: [ClientesClient],
  exports: [ClientesClient],
})
export class ClientesModule {}
