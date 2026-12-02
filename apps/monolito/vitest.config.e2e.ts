import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      '@cobranza/eventos': '../../packages/eventos/src/index.ts',
    },
  },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    fileParallelism: false,
    sequence: {
      shuffle: false,
      hooks: 'list',
    },
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: true,
      },
    },
    env: {
      DB_NAME: process.env.DB_NAME ?? 'cobranza',
      DB_USER: process.env.DB_USER ?? 'app',
      DB_PASSWORD: process.env.DB_PASSWORD ?? 'test',
      DB_HOST_PORT: process.env.DB_HOST_PORT ?? '5435',
      DATABASE_URL: process.env.DATABASE_URL ?? "postgresql://app:test@127.0.0.1:5435/cobranza_e2e",
      // Secreto JWT para pruebas (mínimo 32 caracteres). No es un secreto real.
      JWT_SECRET: 'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      JWT_EXPIRES_IN: '1h',
    },
  },
});
