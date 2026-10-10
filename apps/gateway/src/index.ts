// Three rules for this Worker, enforced by tests/boundaries.test.ts:
//   1. No provider key lives here. The model is called only from the backend.
//   2. No prompt and no voice string lives here. It relays codes, not copy.
//   3. Never log a request body. console.log never receives `body` or `request`.
import { verify } from "./auth";
import { corsHeaders } from "./cors";
import type { Env } from "./env";

export { Quota } from "./quota";

const JSON_HEADERS = { "content-type": "application/json" };
const MAX_BODY = 64 * 1024;
const KINDS = new Set(["tip", "chat", "extract", "portrait"]);
const LANGS = new Set(["es", "en", "it"]);
const UPSTREAM_TIMEOUT_MS = 60_000;

function json(status: number, body: unknown, extra: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });
}

/** Preview tracing only: the Know Her thread id, relayed when it is a UUID. */
function session(request: Request, env: Env): Record<string, string> {
  const id = request.headers.get("x-lei-session") ?? "";
  return env.TRACE_FEEDBACK === "1" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(id) ? { "x-lei-session": id } : {};
}

interface Meta {
  anon: boolean | null;
  limited: boolean;
}

async function generate(request: Request, env: Env, cors: Record<string, string>, meta: Meta): Promise<Response> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return json(413, { code: "invalid" }, cors);
  const buf = await request.arrayBuffer();
  if (buf.byteLength > MAX_BODY) return json(413, { code: "invalid" }, cors);

  let parsed: { kind?: unknown; lang?: unknown } | null = null;
  try {
    parsed = JSON.parse(new TextDecoder().decode(buf));
  } catch {
    parsed = null;
  }
  if (typeof parsed !== "object" || parsed === null || !KINDS.has(parsed.kind as string) || !LANGS.has(parsed.lang as string)) {
    return json(400, { code: "invalid" }, cors);
  }

  const header = request.headers.get("authorization") ?? "";
  const auth = await verify(header.startsWith("Bearer ") ? header.slice(7).trim() : "", env);
  if (auth.status === "invalid") return json(401, { code: "invalid" }, cors);
  if (auth.status === "unavailable") return json(503, { code: "unavailable" }, cors);
  meta.anon = auth.anonymous;

  // Breaker first: one principal must not spend the whole budget because its own bucket happens to be full.
  const global = await env.QUOTA.get(env.QUOTA.idFromName("global")).take("global");
  const user = global.allowed
    ? await env.QUOTA.get(env.QUOTA.idFromName(`user:${auth.userId}`)).take(auth.anonymous ? "anon" : "account")
    : global;
  if (!user.allowed) {
    meta.limited = true;
    return json(429, { code: "limited" }, { ...cors, "retry-after": String(user.retryAfter) });
  }

  // One attempt only: a retry is a second spend on the model. `authorization` is not forwarded.
  let status: number;
  let text: string;
  try {
    const upstream = await fetch(`${env.BACKEND_URL}/v1/generate`, {
      method: "POST",
      headers: { ...JSON_HEADERS, "x-internal-token": env.INTERNAL_TOKEN, ...session(request, env) },
      body: buf,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    status = upstream.status;
    text = await upstream.text();
    JSON.parse(text);
  } catch {
    // No refund here. This is our own fetch throwing or timing out, and the
    // model may well have run and been billed on the other side of it.
    return json(502, { code: "upstream" }, cors);
  }
  if (status >= 500) {
    // The backend answered, and what it answered is that he got nothing. An
    // anonymous session has eight of these a day; a bad afternoon on our side
    // must not be what spends them. Both counters were taken to get here.
    await Promise.all([
      env.QUOTA.get(env.QUOTA.idFromName("global")).refund(),
      env.QUOTA.get(env.QUOTA.idFromName(`user:${auth.userId}`)).refund(),
    ]);
  }
  return new Response(text, { status, headers: { ...JSON_HEADERS, ...cors } });
}

/**
 * The thumb, and only the thumb.
 *
 * `up` or `down` and nothing else — no tip, no reason, no id. Whatever he
 * types to explain a thumbs down stays on his device, because rule 3 above is
 * not negotiable and because a sentence about a tip is a sentence about her.
 * What comes back here is a ratio, which is the part that is any of our
 * business. Reads no quota: this is not a model call and must not cost him one
 * of the eight he has.
 */
async function rate(request: Request, env: Env, cors: Record<string, string>): Promise<Response | string> {
  const buf = await request.arrayBuffer();
  if (buf.byteLength > 64) return json(413, { code: "invalid" }, cors);
  let parsed: { rating?: unknown };
  try {
    parsed = JSON.parse(new TextDecoder().decode(buf)) as { rating?: unknown };
  } catch {
    return json(400, { code: "invalid" }, cors);
  }
  if (parsed.rating !== "up" && parsed.rating !== "down") return json(400, { code: "invalid" }, cors);
  // Exactly one key. Ignoring an extra field would still accept a body carrying
  // his reason, and an endpoint that quietly swallows text it promised never to
  // take is the kind of thing that is true until someone changes a log line.
  if (Object.keys(parsed).length !== 1) return json(400, { code: "invalid" }, cors);

  const header = request.headers.get("authorization") ?? "";
  const auth = await verify(header.startsWith("Bearer ") ? header.slice(7).trim() : "", env);
  if (auth.status === "invalid") return json(401, { code: "invalid" }, cors);
  if (auth.status === "unavailable") return json(503, { code: "unavailable" }, cors);
  return parsed.rating;
}

/**
 * Preview tracing only: his thumb and his words about one reply, relayed to
 * the backend, which pins them on that reply's trace in the local Phoenix.
 * Off (404) unless the preview started with `--trace`; production never sets
 * TRACE_FEEDBACK. The body is relayed, never logged; the backend validates it.
 */
async function feedback(request: Request, env: Env, cors: Record<string, string>): Promise<Response> {
  if (env.TRACE_FEEDBACK !== "1") return json(404, { code: "not_found" }, cors);
  const buf = await request.arrayBuffer();
  if (buf.byteLength > 1024) return json(413, { code: "invalid" }, cors);
  const header = request.headers.get("authorization") ?? "";
  const auth = await verify(header.startsWith("Bearer ") ? header.slice(7).trim() : "", env);
  if (auth.status === "invalid") return json(401, { code: "invalid" }, cors);
  if (auth.status === "unavailable") return json(503, { code: "unavailable" }, cors);
  try {
    const upstream = await fetch(`${env.BACKEND_URL}/v1/feedback`, {
      method: "POST",
      headers: { ...JSON_HEADERS, "x-internal-token": env.INTERNAL_TOKEN },
      body: buf,
      signal: AbortSignal.timeout(10_000),
    });
    return new Response(null, { status: upstream.status === 204 ? 204 : upstream.status === 400 ? 400 : 502, headers: cors });
  } catch {
    return json(502, { code: "upstream" }, cors);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: Object.keys(cors).length ? 204 : 403, headers: cors });
    }
    const { pathname } = new URL(request.url);
    if (request.method === "GET" && pathname === "/health") return json(200, { ok: true }, cors);
    if (request.method === "POST" && pathname === "/v1/generate") {
      const started = Date.now();
      const meta: Meta = { anon: null, limited: false };
      const res = await generate(request, env, cors, meta);
      console.log({ route: "/v1/generate", status: res.status, ms: Date.now() - started, anon: meta.anon, limited: meta.limited });
      return res;
    }
    if (request.method === "POST" && pathname === "/v1/rate") {
      const out = await rate(request, env, cors);
      if (typeof out !== "string") return out;
      console.log({ route: "/v1/rate", status: 204, rating: out });
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method === "POST" && pathname === "/v1/feedback") {
      const res = await feedback(request, env, cors);
      console.log({ route: "/v1/feedback", status: res.status });
      return res;
    }
    return json(404, { code: "not_found" }, cors);
  },
} satisfies ExportedHandler<Env>;
