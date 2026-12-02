import 'dotenv/config';
import { defineConfig } from 'prisma/config';

function obtenerDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL es obligatoria en producción.');
  }
  const user = process.env.DB_USER ?? 'app';
  const password = process.env.DB_PASSWORD ?? '';
  const port = process.env.DB_HOST_PORT ?? '5433';
  const db = process.env.DB_NAME_NOTIFICACIONES ?? 'notificaciones';
  return `postgresql://${user}:${password}@127.0.0.1:${port}/${db}`;
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: obtenerDatabaseUrl(),
  },
});