import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

const ORIGIN = "http://localhost:5173";

describe("gateway", () => {
  it("GET /health is 200 {ok:true}", async () => {
    const res = await SELF.fetch("https://gw/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("unknown route is 404 with a code", async () => {
    const res = await SELF.fetch("https://gw/nope");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ code: "not_found" });
  });

  it("preflight from the allowed origin gets CORS headers", async () => {
    const res = await SELF.fetch("https://gw/v1/generate", {
      method: "OPTIONS",
      headers: { origin: ORIGIN, "access-control-request-method": "POST" },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(res.headers.get("access-control-allow-headers")).toContain("authorization");
  });

  it("preflight allows x-lei-session even when tracing is off", async () => {
    const res = await SELF.fetch("https://gw/v1/generate", {
      method: "OPTIONS",
      headers: { origin: ORIGIN, "access-control-request-method": "POST", "access-control-request-headers": "authorization,content-type,x-lei-session" },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-headers")).toContain("x-lei-session");
  });

  it("preflight from another origin gets no CORS headers", async () => {
    const res = await SELF.fetch("https://gw/v1/generate", {
      method: "OPTIONS",
      headers: { origin: "https://evil.example", "access-control-request-method": "POST" },
    });
    expect(res.status).toBe(403);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });
});
