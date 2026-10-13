import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.toml" },
      // The secret lives in .dev.vars, absent in CI; tests need a known value to assert the forwarded header.
      miniflare: { bindings: { INTERNAL_TOKEN: "test-internal-token" } },
    }),
  ],
  // vitest 5 caches transformed modules on disk by default; the Workers runtime cannot read that cache.
  test: { fsModuleCache: false },
});
