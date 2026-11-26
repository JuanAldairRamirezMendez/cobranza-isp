import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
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
      DB_NAME: 'cobranza',
      DB_USER: 'app',
      DB_PASSWORD: 'cobranza123456789',
      DB_HOST_PORT: '5433',
      // Secreto JWT para pruebas (mínimo 32 caracteres). No es un secreto real.
      JWT_SECRET: 'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      JWT_EXPIRES_IN: '1h',
    },
  },
});
