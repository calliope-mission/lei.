import { defineConfig } from 'vitest/config';

// Node's globalThis.crypto is WebCrypto, so the vault's crypto runs natively;
// fake-indexeddb supplies the store. No DOM: the React hook is a thin wrapper
// over a class that is tested directly.
export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    include: ['test/**/*.test.ts'],
  },
});
