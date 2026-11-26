/* Copyright NetAndes Telecom 2026 — Prisma (monolito modular) */

import 'dotenv/config';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

export function resolverDatabaseUrl(): string {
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
