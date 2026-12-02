import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@cobranza/eventos': '../../packages/eventos/src/index.ts',
    },
  },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    fileParallelism: false,
    sequence: { shuffle: false, hooks: 'list' },
    pool: 'threads',
    poolOptions: { threads: { singleThread: true } },
    env: {
      DB_USER: process.env.DB_USER ?? 'app',
      DB_PASSWORD: process.env.DB_PASSWORD ?? 'test',
      DB_HOST_PORT: process.env.DB_HOST_PORT ?? '5435',
      DB_NAME_CLIENTES: process.env.DB_NAME_CLIENTES ?? 'clientes',
      DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://app:test@127.0.0.1:5435/clientes_e2e",
      JWT_SECRET: 'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      JWT_EXPIRES_IN: '1h',
      INTERNO_TOKEN: 'token_interno_de_pruebas_000000',
      // Sin broker en pruebas: el publicador degrada a no-op.
      RABBITMQ_URL: 'amqp://guest:guest@127.0.0.1:59999',
    },
  },
});
