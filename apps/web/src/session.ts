import type { SupabaseClient, User as AuthUser } from '@supabase/supabase-js';

/**
 * The anonymous session — instant-try, made real.
 *
 * Value is reachable before he has an account, and the store is an anonymous
 * Supabase session rather than bare localStorage, because a real `user_id` is
 * what makes rate limits and row-level security possible without asking him
 * for anything. Anonymous users never sync; the session is identity for the
 * gateway and nothing else until he upgrades in Settings.
 *
 * Everything here is best-effort by design. There is no network in a bedroom
 * with bad wifi, and the whole static surface — day, phase, the copy, the
 * stale admission — works with no session at all. A failure here must never
 * be a wall between him and the thing he opened the app for, so nothing
 * throws, and supabase-js is imported lazily so it is never in the way of
 * first paint.
 */

export type Session =
  | { readonly status: 'ok'; readonly token: string; readonly userId: string; readonly anonymous: boolean }
  /** No `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in this build. */
  | { readonly status: 'disabled' }
  | { readonly status: 'offline' };

const url = import.meta.env['VITE_SUPABASE_URL'] as string | undefined;
const anonKey = import.meta.env['VITE_SUPABASE_ANON_KEY'] as string | undefined;

let clientPromise: Promise<SupabaseClient> | null = null;

/** `null` when the app was built without Supabase configuration. Loads the SDK on first call. */
export function getClient(): Promise<SupabaseClient> | null {
  if (clientPromise) return clientPromise;
  if (!url || !anonKey) return null;
  clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } }),
  );
  return clientPromise;
}

/** Tests hand in a fake; nothing else calls this. */
export function injectClient(client: SupabaseClient | null): void {
  clientPromise = client && Promise.resolve(client);
}

/** Who this device is signed in as, from the cached session. Anonymous until he upgrades in Settings. */
export interface User {
  readonly id: string;
  readonly anonymous: boolean;
  readonly email: string | null;
}

const userOf = (u: AuthUser): User => ({ id: u.id, anonymous: u.is_anonymous ?? true, email: u.email || null });

/** `null` without a session (disabled build, offline before the first sign-in, signed out). */
export async function getUser(): Promise<User | null> {
  const pending = getClient();
  if (pending === null) return null;
  try {
    const session = (await (await pending).auth.getSession()).data.session;
    return session ? userOf(session.user) : null;
  } catch {
    return null;
  }
}

/** Sign-in, upgrade, sign-out and token refresh all land here. Returns the unsubscribe. */
export function onAuthChange(cb: (user: User | null) => void): () => void {
  const pending = getClient();
  if (pending === null) return () => {};
  let sub: { unsubscribe(): void } | null = null;
  let stopped = false;
  pending
    .then((supabase) => {
      if (stopped) return;
      sub = supabase.auth.onAuthStateChange((_event, session) => cb(session ? userOf(session.user) : null)).data.subscription;
    })
    .catch(() => {});
  return () => {
    stopped = true;
    sub?.unsubscribe();
  };
}

/** Restore the session or start an anonymous one. Call after first paint; never await it before. */
export async function getSession(): Promise<Session> {
  const pending = getClient();
  if (pending === null) return { status: 'disabled' };
  try {
    const supabase = await pending;
    const existing = (await supabase.auth.getSession()).data.session;
    const session = existing ?? (await supabase.auth.signInAnonymously()).data.session;
    if (!session) return { status: 'offline' };
    return {
      status: 'ok',
      token: session.access_token,
      userId: session.user.id,
      anonymous: session.user.is_anonymous ?? true,
    };
  } catch {
    return { status: 'offline' };
  }
}
