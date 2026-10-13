import { useSyncExternalStore } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { readLang } from '../i18n';
import { local } from '../local';
import { getClient, getUser } from '../session';
import type { VaultStore } from '../store';
import { VAULT_AAD, decodeSealed, encodeSealed } from './codec';
import { decrypt, encrypt } from './crypto';
import { deviceKey } from './idb';
import { CHAT_CAP, EMPTY_VAULT, RATING_CAP, type Consent, type Vault } from './vault';

/**
 * The one vault row, kept equal across his devices. `docs/architecture.md` § Sync.
 *
 * Anonymous users never sync. A device syncs only once it holds the account's
 * working key, and the proof of that is `lei.vaultVersion` in localStorage:
 * the server version the local vault was last equal to. Absent means off —
 * on a fresh phone, after sign-out, or after another device issued a new
 * code and this one's key went stale.
 *
 * Writes are compare-and-set on `version`. Zero rows updated means someone
 * else wrote first: pull, decrypt, merge, retry once. The merge is field-wise
 * and lossless — unions by id, tombstones win — so a conflict costs a round
 * trip, never a line he wrote.
 *
 * ponytail: single device is the 99 % case. No CRDT, no queue of pending
 * writes; a push that fails offline is simply retried on the next write or
 * the next pull.
 */

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'conflict' | 'offline';

const VERSION_KEY = 'lei.vaultVersion';
const DEBOUNCE_MS = 2_000;

export interface VaultRow {
  readonly ciphertext: string;
  readonly iv: string;
  readonly version: number;
  readonly wrapped_dek: string;
  readonly kdf_salt: string;
}
export type KeyColumns = Pick<VaultRow, 'wrapped_dek' | 'kdf_salt'>;

// ── Observable state for Settings ────────────────────────────────────────────

export interface SyncSnapshot {
  readonly status: SyncStatus;
  /** The server version this device is at; `null` while sync is off. */
  readonly version: number | null;
}

function storedVersion(): number | null {
  const raw = local.get(VERSION_KEY);
  return raw === null ? null : Number(raw);
}

let snap: SyncSnapshot = { status: 'off', version: storedVersion() };
const listeners = new Set<() => void>();
function setSnap(next: Partial<SyncSnapshot>): void {
  snap = { ...snap, ...next };
  for (const fn of listeners) fn();
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const setStatus = (status: SyncStatus) => setSnap({ status });

export const readVersion = (): number | null => snap.version;

/** What the Settings line says, for tests: the hook cannot run outside React. */
export const readStatus = (): SyncStatus => snap.status;

export function writeVersion(version: number | null): void {
  // storage blocked: sync lives for this session only
  if (version === null) local.del(VERSION_KEY);
  else local.set(VERSION_KEY, String(version));
  // A version arriving is the moment sync turns on, and at that moment this
  // device is equal to the server by construction: `issueCode` just wrote the
  // row, or a pull or restore just merged it. Leaving the line on "off" until
  // some later write told him it was not syncing while it was.
  setSnap({ version, status: version === null ? 'off' : snap.status === 'off' ? 'synced' : snap.status });
}

export function useSync(): SyncSnapshot {
  return useSyncExternalStore(subscribe, () => snap);
}

// ── Merge ────────────────────────────────────────────────────────────────────

/** Remote's stamp is newer than local's. A missing stamp is older than any. */
const remoteNewer = (local: Vault, remote: Vault, key: string) => (remote.updatedAt[key] ?? '') > (local.updatedAt[key] ?? '');

const uniq = <T>(xs: readonly T[]) => [...new Set(xs)];

/**
 * Two vaults into one, without losing a line. Scalars: last write wins by the
 * per-field stamp. Lists: union by id, the newer edit of a shared id wins, and
 * an id in either `deleted` is gone from both — a tombstone beats a re-add.
 * Symmetric where it can be, so two devices converge on the same result.
 */
export function merge(local: Vault, remote: Vault): Vault {
  /**
   * Last write wins by the field's own stamp. When neither side stamped it —
   * a vault written by an older build, or the empty vault of a phone that has
   * never touched that field — a value beats the absence of one: a null is
   * not a decision, and preferring local blindly is how a restore onto a
   * fresh phone silently drops the name it has just decrypted.
   */
  const pick = (key: keyof Vault & string): Vault => {
    const mine = local.updatedAt[key] ?? '';
    const theirs = remote.updatedAt[key] ?? '';
    if (theirs > mine) return remote;
    if (mine > theirs) return local;
    return (local as unknown as Record<string, unknown>)[key] == null ? remote : local;
  };
  const deleted = new Set([...local.deleted, ...remote.deleted]);

  const byId = <T extends { readonly id: string; readonly at: string }>(mine: readonly T[], theirs: readonly T[], stamp: string) => {
    const out = new Map<string, T>();
    for (const x of mine) out.set(x.id, x);
    for (const x of theirs) if (!out.has(x.id) || remoteNewer(local, remote, `${stamp}:${x.id}`)) out.set(x.id, x);
    return [...out.values()].filter((x) => !deleted.has(x.id)).sort((a, b) => a.at.localeCompare(b.at));
  };

  const updatedAt: Record<string, string> = { ...remote.updatedAt };
  for (const [k, v] of Object.entries(local.updatedAt)) if (v >= (updatedAt[k] ?? '')) updatedAt[k] = v;

  const seen: Record<string, string[]> = {};
  for (const band of uniq([...Object.keys(local.rotation.seen), ...Object.keys(remote.rotation.seen)])) {
    seen[band] = uniq([...(local.rotation.seen[band] ?? []), ...(remote.rotation.seen[band] ?? [])]);
  }
  const round: Record<string, number> = {};
  for (const band of uniq([...Object.keys(local.rotation.round), ...Object.keys(remote.rotation.round)])) {
    round[band] = Math.max(local.rotation.round[band] ?? 0, remote.rotation.round[band] ?? 0);
  }
  const salts = [local.rotation.salt, remote.rotation.salt].filter(Boolean).sort();

  const consents = new Map<string, Consent>();
  for (const c of [...local.consents, ...remote.consents]) consents.set(`${c.kind}:${c.version}`, c);

  return {
    schema: 1,
    name: pick('name').name,
    anchor: pick('anchor').anchor,
    cycleLen: pick('cycleLen').cycleLen,
    periodLen: pick('periodLen').periodLen,
    observations: byId(local.observations, remote.observations, 'observation'),
    closedTopics: uniq([...local.closedTopics, ...remote.closedTopics]),
    portrait: pick('portrait').portrait,
    chat: byId(local.chat, remote.chat, 'chat').slice(-CHAT_CAP),
    previousTips: uniq([...local.previousTips, ...remote.previousTips]).slice(-12),
    ratings: byId(local.ratings, remote.ratings, 'rating').slice(-RATING_CAP),
    rotation: { salt: salts[0] ?? '', seen, round },
    consents: [...consents.values()],
    updatedAt,
    deleted: [...deleted],
  };
}

// ── The row ──────────────────────────────────────────────────────────────────

const client = (): Promise<SupabaseClient | null> => getClient() ?? Promise.resolve(null);

const signedIn = async () => {
  const user = await getUser();
  return user && !user.anonymous ? user : null;
};

/** Own row or `null`; throws when the server could not be asked. RLS scopes the select. */
export async function fetchRow(): Promise<VaultRow | null> {
  const supabase = await client();
  if (!supabase) return null;
  const { data, error } = await supabase.from('vault').select('ciphertext, iv, version, wrapped_dek, kdf_salt').maybeSingle();
  if (error) throw error;
  return data as VaultRow | null;
}

export async function sealForServer(vault: Vault) {
  return encodeSealed(await encrypt(await deviceKey(), VAULT_AAD, vault));
}

/** The JSON last known equal to the server, so a pull does not echo as a push. */
let lastSynced = '';
let lastConsents = '';

/** The vault just written to the server, verbatim. */
export function markSynced(vault: Vault): void {
  lastSynced = JSON.stringify(vault);
}

/** After a merge from the server: if nothing local was added, the vault *is* the server's and needs no push. */
export function settle(store: VaultStore, remote: Vault): void {
  const merged = JSON.stringify(store.state.vault);
  if (merged === JSON.stringify(merge(remote, remote))) lastSynced = merged;
}

/** Art. 7(1) receipts, one row per (kind, version); a receipt already there is left alone. */
export async function pushConsents(supabase: SupabaseClient, userId: string, consents: readonly Consent[]): Promise<void> {
  const json = JSON.stringify(consents);
  if (consents.length === 0 || json === lastConsents) return;
  // ponytail: the vault receipt carries no language, so the UI language at push time stands in.
  const rows = consents.map((c) => ({ user_id: userId, kind: c.kind, text_version: c.version, lang: readLang(), accepted_at: c.at }));
  const { error } = await supabase.from('consents').upsert(rows, { onConflict: 'user_id,kind,text_version', ignoreDuplicates: true });
  if (!error) lastConsents = json;
}

/**
 * Compare-and-set the row to the current vault. `extra` carries a new wrapped
 * key on "new code". Resolves `false` when nothing was written.
 */
export async function pushVault(store: VaultStore, extra?: KeyColumns, retry = true): Promise<boolean> {
  const version = readVersion();
  const user = await signedIn();
  const supabase = await client();
  if (version === null || !user || !supabase || !store.state.ready) return false;
  setStatus('syncing');
  const vault = store.state.vault;
  let result: { data: unknown[] | null; error: unknown };
  try {
    result = await supabase
      .from('vault')
      .update({ ...(await sealForServer(vault)), ...extra, version: version + 1 })
      .eq('user_id', user.id)
      .eq('version', version)
      .select('version');
  } catch {
    result = { data: null, error: true };
  }
  if (result.error) {
    setStatus('offline');
    return false;
  }
  if ((result.data ?? []).length === 0) {
    setStatus('conflict');
    if (!retry) return false;
    return (await pullVault(store)) && pushVault(store, extra, false);
  }
  writeVersion(version + 1);
  lastSynced = JSON.stringify(vault);
  setStatus('synced');
  void pushConsents(supabase, user.id, vault.consents).catch(() => {});
  return true;
}

/**
 * Bring the server's newer row into the local vault. A blob this device's key
 * cannot open means another device issued a new code: sync goes off here
 * until he enters that code on the Restore screen.
 */
export async function pullVault(store: VaultStore): Promise<boolean> {
  const version = readVersion();
  if (version === null || !(await signedIn()) || !store.state.ready) return false;
  let row: VaultRow | null;
  try {
    row = await fetchRow();
  } catch {
    setStatus('offline');
    return false;
  }
  if (!row) return false;
  if (row.version === version) {
    setStatus('synced');
    return true;
  }
  let remote: Vault;
  try {
    remote = { ...EMPTY_VAULT, ...(await decrypt<Partial<Vault>>(await deviceKey(), VAULT_AAD, decodeSealed(row))), schema: 1 };
  } catch {
    writeVersion(null);
    return false;
  }
  writeVersion(row.version);
  store.update((prev) => merge(prev, remote));
  settle(store, remote);
  setStatus('synced');
  return true;
}

/** Push 2 s after each local write; pull on open and whenever the tab comes back. Returns the stop. */
export function startSync(store: VaultStore): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let seen = store.state.vault;
  let wasReady = store.state.ready;
  const unsubscribe = store.subscribe(() => {
    const { vault, ready } = store.state;
    if (ready && !wasReady) {
      // The stored vault has just been read: now there is something to merge into.
      wasReady = true;
      seen = vault;
      void pullVault(store);
      return;
    }
    if (!ready || vault === seen) return;
    seen = vault;
    if (readVersion() === null) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (JSON.stringify(store.state.vault) !== lastSynced) void pushVault(store);
    }, DEBOUNCE_MS);
  });
  const onVisible = () => {
    if (document.visibilityState === 'visible') void pullVault(store);
  };
  document.addEventListener('visibilitychange', onVisible);
  if (wasReady) void pullVault(store);
  return () => {
    clearTimeout(timer);
    unsubscribe();
    document.removeEventListener('visibilitychange', onVisible);
  };
}
