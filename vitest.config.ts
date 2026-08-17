import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Fastify's first `inject` pays plugin boot on top of module transform, which
    // exceeded the 5s default on a cold run. Not a slow test — a slow first test.
    testTimeout: 20_000,
    hookTimeout: 20_000,
    include: ['{apps,packages,tests}/**/*.test.ts'],
  },
});
