/* Copyright NetAndes Telecom 2026 — Prisma Service (cobranza-service) */

import 'dotenv/config';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

function resolverDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL es obligatoria en producción (base cobranza).');
  }
  const user = process.env.DB_USER ?? 'app';
  const password = process.env.DB_PASSWORD ?? '';
  const port = process.env.DB_HOST_PORT ?? '5433';
  const db = process.env.DB_NAME_COBRANZA ?? 'cobranza_svc';
  return `postgresql://${user}:${password}@127.0.0.1:${port}/${db}`;
}

function crearAdapter(): PrismaPg {
  return new PrismaPg({ connectionString: resolverDatabaseUrl() });
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ adapter: crearAdapter() });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
