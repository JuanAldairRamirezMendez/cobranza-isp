import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    fileParallelism: false,
    sequence: { shuffle: false, hooks: 'list' },
    env: {
      NODE_ENV: 'test',
    },
  },
});