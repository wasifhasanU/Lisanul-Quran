import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Real network round-trips against a local Supabase.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // These tests share one database; running files in parallel would let them
    // see each other's fixtures.
    fileParallelism: false,
  },
});
