import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// @lei/core and @lei/content are source-only workspace packages (.ts / .json,
// resolved through their "exports"). Excluded from esbuild's pre-bundler,
// which cannot follow TypeScript source.
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { exclude: ['@lei/core', '@lei/content'] },
  server: { port: 5173 },
  build: { target: 'es2022', sourcemap: true },
});
