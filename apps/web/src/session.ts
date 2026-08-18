import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * The anonymous session — instant-try, made real.
 *
 * CLAUDE.md: value is reachable before he has an account, and the store is an
 * anonymous Supabase session rather than bare localStorage, because a real
 * `user_id` is what makes rate limits and row-level security possible without
 * asking him for anything.
 *
 * Slice 1 uses it for identity only. Nothing about her is written to the server
 * yet — see the note in `store.ts`. The session exists now so that the first AI
 * call in a later slice is not also the first time this code path runs.
 *
 * Everything here is best-effort by design. There is no network in a bedroom
 * with bad wifi, and the whole static surface — day, phase, the copy, the stale
 * admission — works with no session at all. A failure here must never be a wall
 * between him and the thing he opened the app for.
 */

const url = import.meta.env['VITE_SUPABASE_URL'];
const anonKey = import.meta.env['VITE_SUPABASE_ANON_KEY'];

export type SessionState =
  | { readonly status: 'disabled' }
  | { readonly status: 'pending' }
  | { readonly status: 'ready'; readonly userId: string }
  | { readonly status: 'offline' };

let client: SupabaseClient | null = null;

/** `null` when the app was built without Supabase configuration. */
export function getClient(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  client ??= createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
  return client;
}

/**
 * Restore the session, or start an anonymous one. Never throws, never blocks
 * first paint — the caller renders the app regardless of what this resolves to.
 */
export async function ensureSession(): Promise<SessionState> {
  const supabase = getClient();
  if (supabase === null) return { status: 'disabled' };

  try {
    const existing = await supabase.auth.getSession();
    const current = existing.data.session;
    if (current?.user) return { status: 'ready', userId: current.user.id };

    const created = await supabase.auth.signInAnonymously();
    if (created.error || !created.data.user) return { status: 'offline' };
    return { status: 'ready', userId: created.data.user.id };
  } catch {
    return { status: 'offline' };
  }
}
