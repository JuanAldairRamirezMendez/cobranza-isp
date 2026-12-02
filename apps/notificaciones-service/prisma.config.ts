import 'dotenv/config';
import { defineConfig } from 'prisma/config';

function obtenerDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  // `prisma generate` y `prisma validate` no abren conexión: la URL solo se usa
  // al migrar o al conectar. Se permite el fallback también en producción para
  // que el build de la imagen no dependa de DATABASE_URL; si falta al ejecutar
  // `prisma migrate deploy`, la conexión a localhost fallará de forma explícita.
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