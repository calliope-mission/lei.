import type { Env } from "./env";

/** CORS headers for the one allowed origin; empty for everyone else. */
export function corsHeaders(request: Request, env: Env): Record<string, string> {
  if (request.headers.get("origin") !== env.ALLOWED_ORIGIN) return {};
  return {
    "access-control-allow-origin": env.ALLOWED_ORIGIN,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}
