import { defineConfig } from 'vitest/config';

// apps/gateway runs under @cloudflare/vitest-pool-workers with its own config.
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'packages/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', 'apps/**'],
  },
});
