import { defineConfig } from '@playwright/test';

// Mobile Chromium only: the phone is the product surface, 390×844 is the brand
// guide's reference frame. The dev server is started here with Supabase and
// the gateway pinned to loopback: the smoke proves nothing leaves 127.0.0.1,
// and ai.spec needs the bundle to carry a gateway URL (it answers the routes
// itself). A server you started yourself is reused as-is (see e2e/README.md).
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'e2e/.results',
  reporter: [['list'], ['html', { outputFolder: 'e2e/.report', open: 'never' }]],
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'mobile-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    // --host pins IPv4: on Node ≥ 17 a bare `localhost` may bind ::1 only.
    command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env['CI'],
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:55321',
      // A placeholder is enough for the smoke and for ai.spec, which answer the
      // gateway themselves and never reach Supabase. sync.spec does reach it, so
      // it runs only when the local stack's publishable key is exported —
      // `supabase status -o json` has it. See e2e/README.md.
      VITE_SUPABASE_ANON_KEY: process.env['SUPABASE_ANON_KEY'] ?? 'e2e',
      VITE_GATEWAY_URL: 'http://127.0.0.1:8787',
    },
    timeout: 60_000,
  },
});
