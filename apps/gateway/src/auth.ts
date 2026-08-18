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

/**
 * Three outcomes, not two.
 *
 * Collapsing these into `Principal | null` was a real bug, found the first time
 * the web app called a freshly started gateway (2026-08-18): the very first
 * verification has to fetch the JWKS, that fetch failed transiently, and the
 * user was told "Sesión no válida" — a confident, false statement about his
 * session. The app is not allowed to claim something it does not know.
 *
 * `unavailable` is still fail-closed: nobody gets in. It only changes what we
 * say and what status we say it with, which is the difference between "you are
 * not who you say you are" and "I could not check just now".
 */
export type AuthOutcome =
  | { readonly status: 'ok'; readonly principal: Principal }
  | { readonly status: 'invalid' }
  | { readonly status: 'unavailable' };

export interface AuthVerifier {
  verify(authorizationHeader: string | undefined): Promise<AuthOutcome>;
}

/**
 * Errors that are genuinely about the token. Anything else — a JWKS timeout, a
 * DNS failure, a fetch that never landed — is infrastructure, and must not be
 * reported as a bad session.
 *
 * `ERR_JWKS_NO_MATCHING_KEY` sits on this list deliberately: an unknown `kid` is
 * far more often a forged or foreign token than a key rotation we have not seen,
 * and auth is the place to fail closed on the ambiguous case.
 */
const TOKEN_ERROR_CODES: ReadonlySet<string> = new Set([
  'ERR_JWT_EXPIRED',
  'ERR_JWT_CLAIM_VALIDATION_FAILED',
  'ERR_JWT_INVALID',
  'ERR_JWS_INVALID',
  'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
  'ERR_JWKS_NO_MATCHING_KEY',
  'ERR_JWKS_MULTIPLE_MATCHING_KEYS',
]);

function isTokenError(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && TOKEN_ERROR_CODES.has(code);
}

export function createSupabaseVerifier(opts: {
  jwksUrl: string;
  issuer: string;
}): AuthVerifier {
  const jwks = createRemoteJWKSet(new URL(opts.jwksUrl));

  return {
    async verify(header) {
      if (!header?.startsWith('Bearer ')) return { status: 'invalid' };
      const token = header.slice('Bearer '.length).trim();
      if (token.length === 0) return { status: 'invalid' };

      try {
        const { payload } = await jwtVerify(token, jwks, {
          issuer: opts.issuer,
          audience: 'authenticated',
        });
        const sub = payload.sub;
        if (typeof sub !== 'string' || sub.length === 0) return { status: 'invalid' };

        // Supabase marks anonymous sessions with `is_anonymous`.
        const anonymous = payload['is_anonymous'] === true;
        return { status: 'ok', principal: { userId: sub, anonymous } };
      } catch (error) {
        return isTokenError(error) ? { status: 'invalid' } : { status: 'unavailable' };
      }
    },
  };
}
