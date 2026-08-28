import type { Quota } from "./quota";

export interface Env {
  ALLOWED_ORIGIN: string;
  SUPABASE_URL: string;
  BACKEND_URL: string;
  INTERNAL_TOKEN: string;
  QUOTA: DurableObjectNamespace<Quota>;
}
