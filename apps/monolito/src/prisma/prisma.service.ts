/* Copyright NetAndes Telecom 2026 — Prisma (monolito modular) */

import 'dotenv/config';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';

export function resolverDatabaseUrl(): string {
  // En Railway/producción la URL llega por DATABASE_URL (referencia al servicio Postgres).
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  // En producción es obligatorio DATABASE_URL: fallar claro en vez de intentar localhost.
  if (process.env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL es obligatoria en producción (referencia al Postgres de Railway).');
  }
  // En desarrollo local se arma desde las variables de docker-compose.
  const user = process.env.DB_USER ?? 'app';
  const password = process.env.DB_PASSWORD ?? '';
  const port = process.env.DB_HOST_PORT ?? '5433';
  const db = process.env.DB_NAME ?? 'cobranza';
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

  static async forRootTest() {
    const prisma = new PrismaClient({ adapter: crearAdapter() });
    await prisma.$connect();
    return {
      httpAdapter: prisma,
      providers: { PrismaService: prisma },
      close: async () => { await prisma.$disconnect(); },
    };
  }

  static getPrisma() {
    if (!this._prismaInstance) {
      this._prismaInstance = new PrismaClient({ adapter: crearAdapter() });
      void this._prismaInstance.$connect();
    }
    return this._prismaInstance;
  }

  private static _prismaInstance: PrismaClient | null = null;
}
