import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    fileParallelism: false,
    sequence: { shuffle: false, hooks: 'list' },
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'clave_de_pruebas_jwt_minimo_32_caracteres_000',
      JWT_EXPIRES_IN: '1h',
      AUTH_SERVICE_URL: 'http://localhost:3002',
      CLIENTES_SERVICE_URL: 'http://localhost:3001',
      COBRANZA_SERVICE_URL: 'http://localhost:3005',
      NOTIFICACIONES_SERVICE_URL: 'http://localhost:3003',
      INTERNO_TOKEN: 'token-interno-de-pruebas-de-32-caracteres',
    },
  },
});
