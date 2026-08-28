// Supabase JWT verification, three-valued.
//
// An anonymous session is still a session: it carries a real `sub`, which is
// what quota and RLS key on. Verification is fail-closed either way — nobody
// gets in on `invalid` or `unavailable`. The two differ only in what we admit:
// "you are not who you say you are" (401) versus "I could not check just now"
// (503). `main` had that polarity inverted and told a valid session it was
// invalid the first time a JWKS fetch failed; here `invalid` is the default
// and only the infrastructure classes below are `unavailable`.
import { createRemoteJWKSet, errors, jwtVerify } from "jose";
import type { Env } from "./env";

export type AuthOutcome =
  | { status: "ok"; userId: string; anonymous: boolean }
  | { status: "invalid" }
  | { status: "unavailable" };

let cached: { url: string; jwks: ReturnType<typeof createRemoteJWKSet> } | undefined;

function jwksFor(env: Env) {
  const url = `${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`;
  if (cached?.url !== url) cached = { url, jwks: createRemoteJWKSet(new URL(url)) };
  return cached.jwks;
}

/** Only failures to reach or read the key set. Everything about the token itself is `invalid`. */
function isUnavailable(error: unknown): boolean {
  if (error instanceof errors.JWKSTimeout) return true;
  if (error instanceof errors.JWKSInvalid) return true;
  // Non-200 or non-JSON JWKS response is the only thing jose reports with the generic code.
  if (error instanceof errors.JOSEError) return error.code === "ERR_JOSE_GENERIC";
  // Not a jose error at all: the fetch itself rejected (DNS, connection, abort).
  return true;
}

export async function verify(token: string, env: Env): Promise<AuthOutcome> {
  if (!token) return { status: "invalid" };
  try {
    const { payload } = await jwtVerify(token, jwksFor(env), {
      issuer: `${env.SUPABASE_URL}/auth/v1`,
      audience: "authenticated",
      algorithms: ["ES256", "RS256"],
    });
    if (typeof payload.sub !== "string" || payload.sub.length === 0) return { status: "invalid" };
    return { status: "ok", userId: payload.sub, anonymous: payload["is_anonymous"] === true };
  } catch (error) {
    return isUnavailable(error) ? { status: "unavailable" } : { status: "invalid" };
  }
}
