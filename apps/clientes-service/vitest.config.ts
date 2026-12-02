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
    include: ['**/*.spec.ts'],
  },
});
