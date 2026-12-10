import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/live-concurrency/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
