import { createRemoteJWKSet, jwtVerify } from 'jose';

/**
 * Supabase JWT verification.
 *
 * The session may be anonymous — that is the point of the instant-try flow — but
 * it is never absent. An anonymous Supabase session still carries a real
 * `user_id`, which is what makes rate limiting, quota accounting and row-level
 * security work without a signup screen. "No accounts" would have meant an open
 * LLM proxy on the public internet.
 *
 * Verification is fail-closed: any error is a 401, and a missing JWKS URL is a
 * startup error rather than a silent bypass.
 */

export interface Principal {
  readonly userId: string;
  /** `true` until he links a Google identity. Anonymous is still authenticated. */
  readonly anonymous: boolean;
}

export interface AuthVerifier {
  verify(authorizationHeader: string | undefined): Promise<Principal | null>;
}

export function createSupabaseVerifier(opts: {
  jwksUrl: string;
  issuer: string;
}): AuthVerifier {
  const jwks = createRemoteJWKSet(new URL(opts.jwksUrl));

  return {
    async verify(header) {
      if (!header?.startsWith('Bearer ')) return null;
      const token = header.slice('Bearer '.length).trim();
      if (token.length === 0) return null;

      try {
        const { payload } = await jwtVerify(token, jwks, {
          issuer: opts.issuer,
          audience: 'authenticated',
        });
        const sub = payload.sub;
        if (typeof sub !== 'string' || sub.length === 0) return null;

        // Supabase marks anonymous sessions with `is_anonymous`.
        const anonymous = payload['is_anonymous'] === true;
        return { userId: sub, anonymous };
      } catch {
        return null;
      }
    },
  };
}
