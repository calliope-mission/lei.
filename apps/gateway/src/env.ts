import type { Quota } from "./quota";

export interface Env {
  ALLOWED_ORIGIN: string;
  SUPABASE_URL: string;
  BACKEND_URL: string;
  INTERNAL_TOKEN: string;
  /** "1" only on the preview with `--trace` (docs/plans/evals.md). Never set in wrangler.toml. */
  TRACE_FEEDBACK?: string;
  QUOTA: DurableObjectNamespace<Quota>;
}
