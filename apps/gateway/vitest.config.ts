import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";

export default defineWorkersConfig({
  test: {
    poolOptions: {
      workers: {
        wrangler: { configPath: "./wrangler.toml" },
        // The secret lives in .dev.vars, absent in CI; tests need a known value to assert the forwarded header.
        miniflare: { bindings: { INTERNAL_TOKEN: "test-internal-token" } },
      },
    },
  },
});
