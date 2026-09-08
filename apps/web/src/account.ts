import type { SupabaseClient } from '@supabase/supabase-js';
import { getClient, getUser, type User } from './session';
import { writeVersion } from './vault/sync';

/**
 * The account, from anonymous to his. `docs/architecture.md` § Session/account.
 *
 * An upgrade keeps the same `user_id`: the anonymous user *becomes* the
 * account, by email (`updateUser` sends a one-time code to the address, and
 * `verifyOtp` confirms it) or by Google (`linkIdentity`). Nothing here reads
 * or writes the vault; `recovery.ts` does the key work once he is upgraded.
 *
 * The address may already be his, from another phone. Then the upgrade is a
 * sign-in instead: a code to the same address, verified as `email`, and this
 * device joins that account — anonymous rows are never worth keeping.
 */

const client = (): Promise<SupabaseClient | null> => getClient() ?? Promise.resolve(null);

export const isUpgraded = (user: User | null): user is User => user !== null && !user.anonymous;

export type EmailStart =
  /** A code went out; `verifyEmailCode` finishes. */
  | 'code'
  /** Confirmed on the spot (a stack with confirmations off). */
  | 'done'
  | 'failed';

/** Which verification the pending code answers to: an email change on this user, or a sign-in to an existing one. */
let pendingType: 'email_change' | 'email' = 'email_change';

export async function startEmailUpgrade(email: string): Promise<EmailStart> {
  const supabase = await client();
  if (!supabase) return 'failed';
  try {
    const { data, error } = await supabase.auth.updateUser({ email });
    if (!error) {
      pendingType = 'email_change';
      const u = data.user;
      return u && !u.is_anonymous && (u.email ?? '').toLowerCase() === email.toLowerCase() ? 'done' : 'code';
    }
    if (error.code !== 'email_exists' && !/already|exists/iu.test(error.message)) return 'failed';
    const otp = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (otp.error) return 'failed';
    pendingType = 'email';
    return 'code';
  } catch {
    return 'failed';
  }
}

export async function verifyEmailCode(email: string, token: string): Promise<boolean> {
  const supabase = await client();
  if (!supabase) return false;
  try {
    const { error } = await supabase.auth.verifyOtp({ email, token: token.trim(), type: pendingType });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Set before we leave for Google, read once when the redirect lands. The email
 * upgrade finishes inside one handler; Google's finishes on a fresh page load,
 * with nothing in memory to say what it was for. Session-scoped: it dies with
 * the tab, which is also the only place the return can arrive.
 */
const PENDING = 'lei.google';

/** Something left for Google and has not come back yet. `App` uses it to land him back in Settings. */
export function pendingGoogle(): boolean {
  try {
    return sessionStorage.getItem(PENDING) !== null;
  } catch {
    return false;
  }
}

/** True once, on the load that came back from Google. Clears the mark. */
export function takeGoogleReturn(): boolean {
  if (!pendingGoogle()) return false;
  try {
    sessionStorage.removeItem(PENDING);
  } catch {
    // unreachable: pendingGoogle() just read it
  }
  return true;
}

/**
 * Leaves for Google and comes back to `location.origin` upgraded. The key work an
 * upgrade owes — a code on the first device, a restore on a later one — is Settings'
 * job on the way back in, which is what the mark is for.
 *
 * Needs `enable_manual_linking` and `[auth.external.google]` in the project's auth
 * config; without either, GoTrue refuses and this returns false rather than leaving.
 *
 * ponytail: linking only. A Google identity already on his account (a second phone) needs `signInWithOAuth`
 * instead; swap the call when a second device via Google is wanted.
 */
export async function linkGoogle(): Promise<boolean> {
  const supabase = await client();
  if (!supabase) return false;
  try {
    sessionStorage.setItem(PENDING, '1');
  } catch {
    // storage blocked: the upgrade still lands, the code screen waits for his next tap
  }
  try {
    const { error } = await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: location.origin } });
    if (error) takeGoogleReturn();
    return !error;
  } catch {
    takeGoogleReturn();
    return false;
  }
}

/** This device only. The vault stays; the phone is a local-only phone again. */
export async function signOut(): Promise<void> {
  writeVersion(null);
  const supabase = await client();
  if (!supabase) return;
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // offline: the session dies with the next refresh anyway
  }
}

/**
 * The server side of "delete everything": `delete_own_account()` cascades
 * the vault and consent rows with the auth user. Offline or anonymous, the
 * error is ignored — there is nothing of hers on the server for an anonymous
 * user, and the local wipe that follows is the part that matters.
 */
export async function deleteAccount(): Promise<void> {
  writeVersion(null);
  const supabase = await client();
  if (!supabase) return;
  try {
    if (await getUser()) await supabase.rpc('delete_own_account');
  } catch {
    // ignored by design
  }
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // the user is gone server-side; the local session is dropped either way
  }
}
