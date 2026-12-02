import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * Obtiene la URL de conexión a PostgreSQL desde DATABASE_URL o, en desarrollo local,
 * la construye a partir de las variables de docker-compose.yml usando DB_NAME_GATEWAY.
 */
function obtenerDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const user = process.env.DB_USER ?? 'app';
  const password = process.env.DB_PASSWORD ?? '';
  const port = process.env.DB_HOST_PORT ?? '5433';
  const db = process.env.DB_NAME_GATEWAY ?? 'gateway';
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
