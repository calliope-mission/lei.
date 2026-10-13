import type { IsoDate } from '@lei/core/cycle';
import type { RotationState } from '@lei/core/rotation';
import type { Category, Observation } from '@lei/core/wire';
import { VAULT_AAD } from './codec';
import { decrypt, encrypt, type Sealed } from './crypto';
import { BLOB_ID, KEY_ID, deviceKey, forgetKey, idb } from './idb';

/**
 * Everything he has told the app about her, as one encrypted blob.
 *
 * One anchor date, no history: the type is the guarantee that a log of her
 * cannot be rendered, because it cannot be stored. `docs/spec-personalization.md`
 * § 5 owns the rest of the rules; `docs/architecture.md` the key hierarchy.
 */

export type { Category, Observation };

export interface Turn {
  readonly id: string;
  readonly role: 'him' | 'her';
  readonly text: string;
  readonly at: string;
}

/**
 * What he thought of a generated tip or one of her Know Her lines. His judgement of her, never hers: the
 * reason is his own words about a line the app wrote, and it never leaves the
 * device — only the thumb itself is counted, and only as an enum.
 */
export interface Rating {
  readonly id: string;
  readonly at: string;
  readonly rating: 'up' | 'down';
  /** Only on a thumbs down, and only if he wrote one. ≤ 500. */
  readonly reason?: string;
  /** The title of the tip he rated, or her chat line, so the list means something to him later. */
  readonly tip: string;
  /** Set on a Know Her line; absent on a tip, which is every rating stored before it. */
  readonly surface?: 'chat';
}

export interface Consent {
  readonly kind: 'her-data' | 'her-context-to-ai';
  readonly version: string;
  readonly at: string;
}

export interface Vault {
  readonly schema: 1;
  /** First name or nickname, ≤ 40. No surnames, ever. */
  readonly name: string | null;
  readonly anchor: IsoDate | null;
  readonly cycleLen: number;
  readonly periodLen: number;
  readonly observations: readonly Observation[];
  /** Topics closed by a skip. Never asked about again; what he already said still stands. */
  readonly closedTopics: readonly Category[];
  readonly portrait: string | null;
  /** Layer 1, the raw transcript. His to read and delete; the last 200 turns. */
  readonly chat: readonly Turn[];
  /** Prior tips, so the generator can be told to change angle. */
  readonly previousTips: readonly string[];
  /** His thumbs on generated tips, newest 50. Local; the reason never syncs out as text he did not send. */
  readonly ratings: readonly Rating[];
  readonly rotation: RotationState;
  /** Art. 7(1) receipts. For anonymous users this is the only copy. */
  readonly consents: readonly Consent[];
  /** Per-field timestamps for the sync merge (Phase 5). */
  readonly updatedAt: Readonly<Record<string, string>>;
  /** Tombstones: an id here beats a re-add from another device. */
  readonly deleted: readonly string[];
}

export const CHAT_CAP = 200;
export const RATING_CAP = 50;

export const EMPTY_VAULT: Vault = {
  schema: 1,
  name: null,
  anchor: null,
  cycleLen: 28,
  periodLen: 5,
  observations: [],
  closedTopics: [],
  portrait: null,
  chat: [],
  previousTips: [],
  ratings: [],
  rotation: { salt: '', seen: {}, round: {} },
  consents: [],
  updatedAt: {},
  deleted: [],
};

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** An empty vault with its own rotation salt, so the first save already carries one. */
export function freshVault(): Vault {
  return { ...EMPTY_VAULT, rotation: { ...EMPTY_VAULT.rotation, salt: hex(crypto.getRandomValues(new Uint8Array(8))) } };
}

/**
 * Set when a blob exists but could not be decrypted. While it is set, saves
 * are refused: encrypting an empty vault over a blob we merely failed to read
 * would turn a maybe-recoverable state into a certain loss.
 */
let unreadable = false;

/** Never throws. `readable: false` means a blob is there and we cannot read it. */
export async function loadVault(): Promise<{ vault: Vault; readable: boolean }> {
  let blob: Sealed | undefined;
  try {
    blob = await idb<Sealed | undefined>('readonly', (s) => s.get(BLOB_ID));
  } catch {
    // Storage itself failed: nothing is there to protect, and the session
    // keeps working from memory.
    return { vault: freshVault(), readable: true };
  }
  if (!blob) return { vault: freshVault(), readable: true };
  try {
    const parsed = await decrypt<Partial<Vault>>(await deviceKey(), VAULT_AAD, blob);
    unreadable = false;
    return { vault: { ...EMPTY_VAULT, ...parsed, schema: 1 }, readable: true };
  } catch {
    unreadable = true;
    return { vault: EMPTY_VAULT, readable: false };
  }
}

/** Resolves `false` when nothing was persisted. Never throws. */
export async function saveVault(vault: Vault): Promise<boolean> {
  if (unreadable) return false;
  try {
    const pruned = vault.chat.length > CHAT_CAP ? { ...vault, chat: vault.chat.slice(-CHAT_CAP) } : vault;
    const sealed = await encrypt(await deviceKey(), VAULT_AAD, pruned);
    await idb('readwrite', (s) => s.put(sealed, BLOB_ID));
    return true;
  } catch {
    return false;
  }
}

/** Deletion means deletion: the ciphertext AND the key that could read it. */
export async function wipeVault(): Promise<void> {
  // Drop the memoised key too, or the next save re-encrypts under a key this
  // just deleted from disk and nothing could read the result back.
  forgetKey();
  unreadable = false;
  try {
    await idb('readwrite', (s) => s.delete(BLOB_ID));
    await idb('readwrite', (s) => s.delete(KEY_ID));
  } catch {
    // nothing left to do
  }
}
