import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * `@her/core` is consumed as TypeScript source, not as a built artifact, so it
 * must not be pre-bundled — its `exports` point at `.ts` files and its internal
 * specifiers carry the `.js` suffix that `NodeNext` requires. Vite resolves
 * those back to `.ts`; esbuild's dependency optimiser does not.
 */
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { exclude: ['@her/core'] },
  server: { port: 5173 },
  build: { target: 'es2022', sourcemap: true },
});
