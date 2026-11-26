import 'dotenv/config';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * Resuelve la URL de conexión a PostgreSQL desde DATABASE_URL o desde las
 * variables individuales usadas por docker-compose.yml en desarrollo local.
 */
export function resolverDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  if (env.DATABASE_URL) {
    return env.DATABASE_URL;
  }
  const user = env.DB_USER ?? 'app';
  const password = env.DB_PASSWORD ?? '';
  const port = env.DB_HOST_PORT ?? '5433';
  const db = env.DB_NAME ?? 'cobranza';
  return `postgresql://${user}:${password}@127.0.0.1:${port}/${db}`;
}

/**
 * Servicio global de acceso a PostgreSQL mediante Prisma 7 y @prisma/adapter-pg.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly pool: pg.Pool;

  constructor() {
    const connectionString = resolverDatabaseUrl();
    const pool = new pg.Pool({ connectionString });
    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }
}
