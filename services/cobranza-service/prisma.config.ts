import 'dotenv/config';
import { defineConfig } from 'prisma/config';

/**
 * URL de la base lógica `cobranza`. En local se construye desde las variables de
 * docker-compose.yml (DB_NAME_COBRANZA); en CI/producción la inyecta DATABASE_URL.
 */
function obtenerDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const user = process.env.DB_USER ?? 'app';
  const password = process.env.DB_PASSWORD ?? '';
  const port = process.env.DB_HOST_PORT ?? '5433';
  const db = process.env.DB_NAME_COBRANZA ?? 'cobranza_svc';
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
