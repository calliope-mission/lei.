import { getClient, getUser } from '../session';
import type { VaultStore } from '../store';
import { VAULT_AAD, decodeSealed, encodeSealed, fromHex, toHex } from './codec';
import { decrypt, deriveKek, encrypt, rekey, unwrapDek } from './crypto';
import { KEY_ID, forgetKey, idb } from './idb';
import { EMPTY_VAULT, saveVault, type Vault } from './vault';
import { fetchRow, markSynced, merge, pushConsents, readVersion, settle, writeVersion } from './sync';

/**
 * The recovery code, both directions. `docs/spec-personalization.md` § 5.
 *
 * `issueCode` runs `rekey()` — at upgrade and for "new code", the same
 * routine — and writes the row *before* touching the local key: the server
 * accepts the new wrapped key first, and only then does this device switch
 * to it. A conflict or a dropped connection leaves the device exactly as it
 * was. `restore` is the other direction: the code opens the wrapped key, the
 * key opens the blob, the blob merges into whatever this phone already had.
 *
 * Sync is not on until the Recovery screen's "I've saved it": the caller
 * writes the returned version then, and not before.
 */

export interface Issued {
  /** Shown once. Never stored, never sent. */
  readonly code: string;
  readonly version: number;
}

/** `null` when this device is anonymous, cannot read its own vault, or the server said no. */
export async function issueCode(store: VaultStore): Promise<Issued | null> {
  const user = await getUser();
  const supabase = await (getClient() ?? Promise.resolve(null));
  if (!user || user.anonymous || !supabase || !store.state.ready || !store.state.readable) return null;

  const vault = store.state.vault;
  const { key, wrappedDek, kdfSalt, code } = await rekey();
  const columns = { ...encodeSealed(await encrypt(key, VAULT_AAD, vault)), wrapped_dek: toHex(wrappedDek), kdf_salt: toHex(kdfSalt) };

  let current: number | null;
  try {
    // A row this device has no key for (a lost code) is overwritten: that is what "new code" means.
    current = readVersion() ?? (await fetchRow())?.version ?? null;
  } catch {
    return null;
  }
  let version: number;
  if (current === null) {
    const { data, error } = await supabase.from('vault').insert({ user_id: user.id, ...columns }).select('version').single();
    if (error || !data) return null;
    version = (data as { version: number }).version;
  } else {
    const { data, error } = await supabase
      .from('vault')
      .update({ ...columns, version: current + 1 })
      .eq('user_id', user.id)
      .eq('version', current)
      .select('version');
    if (error || !data || data.length === 0) return null;
    version = current + 1;
  }

  // The server holds the new key; now this device does too.
  // ponytail: a local save already in flight under the old key could land after this one; a Web Lock closes that if it ever shows.
  await idb('readwrite', (s) => s.put(key, KEY_ID));
  forgetKey();
  if (!(await saveVault(store.state.vault))) return null;
  markSynced(vault);
  await pushConsents(supabase, user.id, vault.consents).catch(() => {});
  return { code, version };
}

/**
 * A new phone, from the code alone. Wrong code, no row, or a blob the
 * unwrapped key cannot open all resolve `false` and change nothing here.
 * Whatever this phone already held is merged in, tombstones winning, and
 * pushed back by the normal path.
 */
export async function restore(store: VaultStore, code: string): Promise<boolean> {
  if (!store.state.ready || !store.state.readable) return false;
  let row;
  try {
    row = await fetchRow();
  } catch {
    return false;
  }
  if (!row) return false;
  let key: CryptoKey;
  let remote: Vault;
  try {
    key = await unwrapDek(fromHex(row.wrapped_dek), await deriveKek(code, fromHex(row.kdf_salt)));
    remote = { ...EMPTY_VAULT, ...(await decrypt<Partial<Vault>>(key, VAULT_AAD, decodeSealed(row))), schema: 1 };
  } catch {
    return false;
  }
  await idb('readwrite', (s) => s.put(key, KEY_ID));
  forgetKey();
  writeVersion(row.version);
  store.update((prev) => merge(prev, remote));
  settle(store, remote);
  return true;
}
