import { defineConfig } from '@playwright/test';

// Mobile Chromium only: the phone is the product surface, 390×844 is the brand
// guide's reference frame. The dev server is started here with Supabase unset
// so the smoke can prove nothing leaves 127.0.0.1; a server you started
// yourself is reused as-is (see e2e/README.md).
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
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', VITE_GATEWAY_URL: '' },
    timeout: 60_000,
  },
});
