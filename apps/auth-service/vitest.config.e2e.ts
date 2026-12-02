import { defineConfig } from 'vitest/config';

export default defineConfig({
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
      DB_PASSWORD: process.env.DB_PASSWORD ?? 'cobranza123456789',
      DB_HOST_PORT: process.env.DB_HOST_PORT ?? '5434',
      DB_NAME_AUTH: process.env.DB_NAME_AUTH ?? 'auth',
      DATABASE_URL: process.env.DATABASE_URL ?? '',
      // Secreto JWT para pruebas (mínimo 32 caracteres). No es un secreto real.
      JWT_SECRET: 'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      JWT_EXPIRES_IN: '1h',
    },
  },
});
