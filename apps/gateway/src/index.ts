// Three rules for this Worker, enforced by tests/boundaries.test.ts:
//   1. No provider key lives here. Anthropic is called only from the backend.
//   2. No prompt and no voice string lives here. It relays codes, not copy.
//   3. Never log a request body. console.log never receives `body` or `request`.
import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";

const JSON_HEADERS = { "content-type": "application/json" };

function corsHeaders(request: Request, env: Env): Record<string, string> {
  if (request.headers.get("origin") !== env.ALLOWED_ORIGIN) return {};
  return {
    "access-control-allow-origin": env.ALLOWED_ORIGIN,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "86400",
    vary: "origin",
  };
}

function json(status: number, body: unknown, extra: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: Object.keys(cors).length ? 204 : 403, headers: cors });
    }
    const { pathname } = new URL(request.url);
    if (request.method === "GET" && pathname === "/health") return json(200, { ok: true }, cors);
    return json(404, { code: "not_found" }, cors);
  },
} satisfies ExportedHandler<Env>;

// Per-user and global counters arrive in Phase 4; until then every check passes.
export class Quota extends DurableObject<Env> {
  override async fetch(): Promise<Response> {
    return new Response(null, { status: 200 });
  }
}
