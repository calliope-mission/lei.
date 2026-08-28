import type { SupabaseClient } from '@supabase/supabase-js';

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
  if (!url || !anonKey) return null;
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } }),
  );
  return clientPromise;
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
