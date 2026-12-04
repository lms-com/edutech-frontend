import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    pool: 'vmThreads',
    include: ['src/__tests__/**/*.test.{ts,tsx}'],
  },
});
