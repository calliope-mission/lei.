import { SELF, env, reset, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { type JWK, SignJWT, exportJWK, generateKeyPair } from "jose";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Env as GatewayEnv } from "../src/env";
import worker from "../src/index";
import { fetchMock } from "./fetch-mock";

// `env` from cloudflare:test is typed as Cloudflare.Env.
declare global {
  namespace Cloudflare {
    interface Env extends GatewayEnv {}
  }
}

const ORIGIN = "http://localhost:5173";
const JWKS_PATH = "/auth/v1/.well-known/jwks.json";
const UID = "11111111-2222-4333-8444-555555555555";
// A body the console must never see, in her name.
const BODY = { kind: "tip", lang: "es", her: { name: "Marisol-canary" } };
const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/u, "").replace(/\+/gu, "-").replace(/\//gu, "_");

let privateKey: CryptoKey;
let jwks: { keys: JWK[] };

beforeAll(async () => {
  const pair = await generateKeyPair("ES256", { extractable: true });
  privateKey = pair.privateKey;
  jwks = { keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "ES256", use: "sig" }] };
  fetchMock.activate();
  fetchMock.disableNetConnect();
});
// Each test starts with empty counters, as the old pool's isolated storage did.
afterEach(async () => {
  vi.restoreAllMocks();
  await reset();
});

function jwt(claims: Record<string, unknown> = {}, opts: { iss?: string; aud?: string; alg?: string; key?: CryptoKey | Uint8Array } = {}) {
  return new SignJWT({ is_anonymous: true, ...claims })
    .setProtectedHeader({ alg: opts.alg ?? "ES256", kid: "k1" })
    .setIssuer(opts.iss ?? `${env.SUPABASE_URL}/auth/v1`)
    .setAudience(opts.aud ?? "authenticated")
    .setSubject(UID)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(opts.key ?? privateKey);
}

function post(token: string | null, body: unknown = BODY, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { origin: ORIGIN, "content-type": "application/json", ...extra };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return SELF.fetch("https://gw/v1/generate", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
}

function backend() {
  return fetchMock.get(env.BACKEND_URL).intercept({ path: "/v1/generate", method: "POST" });
}
function jwksReply(status: number, times = 1) {
  fetchMock.get(env.SUPABASE_URL).intercept({ path: JWKS_PATH }).reply(status, jwks).times(times);
}

const userStub = () => env.QUOTA.get(env.QUOTA.idFromName(`user:${UID}`));
const globalStub = () => env.QUOTA.get(env.QUOTA.idFromName("global"));
const today = () => new Date().toISOString().slice(0, 10);
const seed = (stub: ReturnType<typeof userStub>, n: number) =>
  runInDurableObject(stub, (_, state) => {
    state.storage.sql.exec("INSERT INTO counts VALUES (?, ?)", `d:${today()}`, n);
  });

// The JWKS is cached per isolate after the first successful fetch, so the
// failure case has to run before anything succeeds.
describe("auth when the key set is unreachable", () => {
  it("JWKS 500 is 503 unavailable, not 401", async () => {
    jwksReply(500);
    const res = await post(await jwt());
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ code: "unavailable" });
  });
});

describe("POST /v1/generate", () => {
  beforeAll(() => jwksReply(200));

  it("forwards a valid anonymous token to the backend and relays the reply verbatim", async () => {
    const spy = vi.spyOn(console, "log");
    let seen: { headers: Record<string, string>; body: string } | undefined;
    backend().reply((opts) => {
      seen = { headers: Object.fromEntries(Object.entries(opts.headers as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v])), body: String(opts.body) };
      return { statusCode: 200, data: { status: "ok", kind: "tip", output: { text: "x" } }, responseOptions: { headers: { "content-type": "application/json" } } };
    });

    const res = await post(await jwt());
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(await res.json()).toEqual({ status: "ok", kind: "tip", output: { text: "x" } });

    expect(seen?.body).toBe(JSON.stringify(BODY));
    expect(seen?.headers["x-internal-token"]).toBe("test-internal-token");
    expect(seen?.headers["authorization"]).toBeUndefined();

    const logged = spy.mock.calls.flat().map((a) => JSON.stringify(a)).join("\n");
    expect(logged).toContain('"route":"/v1/generate"');
    expect(logged).toContain('"anon":true');
    expect(logged).not.toMatch(/Marisol|Bearer|authorization|kind|lang/u);
  });

  it("an account token is logged as anon:false", async () => {
    const spy = vi.spyOn(console, "log");
    backend().reply(200, { status: "ok" });
    expect((await post(await jwt({ is_anonymous: false }))).status).toBe(200);
    expect(spy.mock.calls.flat().map((a) => JSON.stringify(a)).join()).toContain('"anon":false');
  });

  it("relays a backend error status without retrying", async () => {
    let calls = 0;
    backend()
      .reply(() => {
        calls += 1;
        return { statusCode: 500, data: { code: "upstream" } };
      })
      .times(1);
    const res = await post(await jwt());
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: "upstream" });
    expect(calls).toBe(1);
  });

  it("a non-JSON backend reply is 502 upstream", async () => {
    backend().reply(200, "<html>");
    const res = await post(await jwt());
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ code: "upstream" });
  });

  it("a backend that cannot be reached is 502 upstream", async () => {
    backend().replyWithError(new Error("connection refused"));
    const res = await post(await jwt());
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ code: "upstream" });
  });

  it("no token is 401", async () => {
    expect((await post(null)).status).toBe(401);
  });

  it("forged alg:none is 401", async () => {
    const payload = { sub: UID, iss: `${env.SUPABASE_URL}/auth/v1`, aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600, is_anonymous: true };
    const res = await post(`${b64({ alg: "none", kid: "k1" })}.${b64(payload)}.`);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ code: "invalid" });
  });

  it("HS256 is 401", async () => {
    const res = await post(await jwt({}, { alg: "HS256", key: new TextEncoder().encode("a-shared-secret-nobody-should-accept") }));
    expect(res.status).toBe(401);
  });

  it("wrong issuer is 401", async () => {
    expect((await post(await jwt({}, { iss: "https://other.example/auth/v1" }))).status).toBe(401);
  });

  it("wrong audience is 401", async () => {
    expect((await post(await jwt({}, { aud: "anon" }))).status).toBe(401);
  });

  it("a signature from an unknown key is 401", async () => {
    const other = await generateKeyPair("ES256");
    expect((await post(await jwt({}, { key: other.privateKey }))).status).toBe(401);
  });

  it("7th call in a minute is 429 with retry-after", async () => {
    backend().reply(200, { status: "ok" }).times(6);
    const token = await jwt();
    for (let i = 0; i < 6; i += 1) expect((await post(token)).status).toBe(200);
    const res = await post(token);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ code: "limited" });
    const retry = Number(res.headers.get("retry-after"));
    expect(retry).toBeGreaterThanOrEqual(1);
    expect(retry).toBeLessThanOrEqual(60);
  });

  it("daily anonymous cap of 30 is 429 until midnight UTC", async () => {
    await seed(userStub(), 29);
    expect((await userStub().take("anon")).allowed).toBe(true);
    const res = await post(await jwt());
    expect(res.status).toBe(429);
    const retry = Number(res.headers.get("retry-after"));
    expect(retry).toBeGreaterThanOrEqual(1);
    expect(retry).toBeLessThanOrEqual(86_400);
  });

  it("a 5xx from the backend refunds the day but still costs a burst slot", async () => {
    // Reported 2026-09-12: the Anthropic credit balance was empty, the backend
    // answered 502 on every call, and eight of those spent an anonymous
    // session's whole day. He got nothing and paid for it.
    backend().reply(502, { code: "upstream" }).times(3);
    const token = await jwt();
    for (let i = 0; i < 3; i += 1) expect((await post(token)).status).toBe(502);

    const day = `d:${new Date().toISOString().slice(0, 10)}`;
    const minute = (n: number) => n;
    await runInDurableObject(userStub(), (_, state) => {
      const row = (k: string) =>
        state.storage.sql.exec<{ n: number }>("SELECT n FROM counts WHERE key = ?", k).toArray()[0]?.n ?? 0;
      expect(row(day), "the day is given back").toBe(0);
      const burst = state.storage.sql
        .exec<{ n: number }>("SELECT n FROM counts WHERE key LIKE 'm:%'")
        .toArray()
        .reduce((a, r) => a + r.n, 0);
      expect(minute(burst), "the burst counter is not").toBe(3);
    });
    await runInDurableObject(globalStub(), (_, state) => {
      const n = state.storage.sql.exec<{ n: number }>("SELECT n FROM counts WHERE key = ?", day).toArray()[0]?.n ?? 0;
      expect(n, "the breaker is given back too: no model call, no spend").toBe(0);
    });
  });

  it("a 200 still spends the day", async () => {
    backend().reply(200, { status: "ok" });
    expect((await post(await jwt())).status).toBe(200);
    const day = `d:${new Date().toISOString().slice(0, 10)}`;
    await runInDurableObject(userStub(), (_, state) => {
      expect(state.storage.sql.exec<{ n: number }>("SELECT n FROM counts WHERE key = ?", day).toArray()[0]?.n).toBe(1);
    });
  });

  it("/v1/rate takes the thumb, refuses anything else, and spends no quota", async () => {
    const token = await jwt();
    const send = (body: unknown) =>
      SELF.fetch("https://gw.test/v1/rate", {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN, authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });

    expect((await send({ rating: "up" })).status).toBe(204);
    expect((await send({ rating: "down" })).status).toBe(204);
    // Anything that is not the enum is refused, and a reason is not the enum:
    // his sentence about a tip is a sentence about her and never leaves the device.
    expect((await send({ rating: "down", reason: "too vague" })).status).toBe(400);
    expect((await send({ rating: "meh" })).status).toBe(400);
    expect((await send({})).status).toBe(400);

    // A thumb is not a model call and must not cost him one of the eight.
    await runInDurableObject(userStub(), (_, state) => {
      expect(state.storage.sql.exec("SELECT count(*) AS c FROM counts").one().c).toBe(0);
    });
  });

  it("x-lei-session reaches the backend only on --trace, and only as a UUID", async () => {
    const sid = "0b6c3a3e-6a35-4f0e-9a2b-7d1c2f3e4a5b";
    const seen: (string | null)[] = [];
    const send = async (traceOn: boolean, id: string) => {
      fetchMock
        .get(env.BACKEND_URL)
        .intercept({ path: "/v1/generate", method: "POST" })
        .reply((opts) => {
          seen.push(new Headers(opts.headers as HeadersInit).get("x-lei-session"));
          return { statusCode: 200, data: { status: "ok" } };
        });
      jwksReply(200);
      const req = new Request("https://gw.test/v1/generate", {
        method: "POST",
        headers: { "content-type": "application/json", origin: ORIGIN, authorization: `Bearer ${await jwt()}`, "x-lei-session": id },
        body: JSON.stringify(BODY),
      });
      return worker.fetch(req, traceOn ? { ...env, TRACE_FEEDBACK: "1" } : env);
    };
    await send(false, sid);
    await send(true, sid);
    await send(true, "not-a-uuid");
    expect(seen).toEqual([null, sid, null]);
  });

  it("/v1/feedback is gone unless the preview runs with --trace", async () => {
    const res = await SELF.fetch("https://gw.test/v1/feedback", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, authorization: `Bearer ${await jwt()}` },
      body: JSON.stringify({ trace: "0123456789abcdef", rating: "down", reason: "too long" }),
    });
    expect(res.status).toBe(404);
  });

  it("/v1/feedback on --trace relays to the backend with the internal token, logs no body", async () => {
    const body = JSON.stringify({ trace: "0123456789abcdef", rating: "down", reason: "Marisol-canary" });
    fetchMock
      .get(env.BACKEND_URL)
      .intercept({ path: "/v1/feedback", method: "POST", headers: { "x-internal-token": "test-internal-token" }, body })
      .reply(204);
    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => void logs.push(JSON.stringify(a)));
    const req = new Request("https://gw.test/v1/feedback", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, authorization: `Bearer ${await jwt()}` },
      body,
    });
    const res = await worker.fetch(req, { ...env, TRACE_FEEDBACK: "1" });
    expect(res.status).toBe(204);
    expect(logs.join()).not.toContain("Marisol-canary");
  });

  it("/v1/rate without a valid token is 401", async () => {
    const res = await SELF.fetch("https://gw.test/v1/rate", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body: JSON.stringify({ rating: "up" }),
    });
    expect(res.status).toBe(401);
  });

  it("an account gets 30 a day", async () => {
    await seed(userStub(), 29);
    expect((await userStub().take("account")).allowed).toBe(true);
    expect((await userStub().take("account")).allowed).toBe(false);
  });

  it("global breaker at 1500 a day is 429 before the user is even counted", async () => {
    await seed(globalStub(), 1499);
    expect((await globalStub().take("global")).allowed).toBe(true);
    const res = await post(await jwt());
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ code: "limited" });
    await runInDurableObject(userStub(), (_, state) => {
      expect(state.storage.sql.exec("SELECT count(*) AS c FROM counts").one().c).toBe(0);
    });
  });

  it("the midnight alarm clears the counters", async () => {
    await seed(userStub(), 30);
    expect((await userStub().take("anon")).allowed).toBe(false);
    expect(await runDurableObjectAlarm(userStub())).toBe(true);
    expect((await userStub().take("anon")).allowed).toBe(true);
  });

  it("body over 64 KiB is 413", async () => {
    const res = await post(await jwt(), JSON.stringify({ kind: "tip", lang: "es", pad: "x".repeat(64 * 1024) }));
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ code: "invalid" });
  });

  it("unknown kind, unknown lang and non-JSON are 400 invalid", async () => {
    const token = await jwt();
    for (const body of [{ kind: "poem", lang: "es" }, { kind: "tip", lang: "fr" }, "{not json", "[]"]) {
      const res = await post(token, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(await res.json()).toEqual({ code: "invalid" });
    }
  });

  it("a request from another origin gets no CORS headers", async () => {
    backend().reply(200, { status: "ok" });
    const res = await post(await jwt(), BODY, { origin: "https://evil.example" });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });
});
