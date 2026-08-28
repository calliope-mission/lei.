import type { Observation, ObservationCategory } from '@her/core/schemas';

/**
 * Tier 2: everything he has told the app about her.
 *
 * Encrypted at rest with a device-held AES-256-GCM key that is generated
 * **non-extractable** and kept in IndexedDB, exactly as `docs/architecture.md`
 * draws it. Non-extractable means the raw bytes cannot be read back out even by
 * this code: `crypto.subtle.exportKey` throws. Anything that reads the store
 * without going through the browser's crypto — devtools, a backup, another
 * script — sees ciphertext.
 *
 * What is NOT here yet, and is owed before any of this syncs:
 * the recovery-code KEK that wraps the DEK. Without it, clearing site data
 * loses the portrait permanently. That is the honest trade while everything is
 * device-local: no recovery path, but also nothing on a server to recover from.
 *
 * `docs/spec-personalization.md`: every stored line is attributed — `dicho` when
 * he said it, `inferido` when the app inferred it — and that attribution is what
 * lets a tip say "me has contado que…" instead of asserting it as fact about her.
 */

const DB = 'her.vault';
const STORE = 'v1';
const KEY_ID = 'dek';
const BLOB_ID = 'ella';

/** One line of the conversation. `el` is him typing; `ella` is the app. */
export interface Turn {
  readonly rol: 'el' | 'ella';
  readonly texto: string;
}

export interface Ella {
  /** First name or nickname only. No surnames, ever. */
  readonly nombre: string | null;
  readonly retrato: string | null;
  readonly observaciones: readonly Observation[];
  /** Topics permanently closed by a skip. A hard exclusion, never retried. */
  readonly temasCerrados: readonly ObservationCategory[];
  /** Prior tips, so the generator can be told to change angle. */
  readonly anteriores: readonly string[];
  /**
   * Layer 1 of the memory architecture: what he actually typed, kept so he can
   * see it and delete it. It is never sent as context beyond the recent window
   * the chat prompt takes — the portrait is what carries forward, not the
   * transcript, because a transcript carries his framing forward as fact.
   *
   * ponytail: uncapped on purpose — it is his to read and delete, so trimming it
   * is a product call, not a cleanup. Every `saveElla` re-encrypts the whole
   * blob, so if writes get slow, page or cap it here rather than anywhere else.
   */
  readonly conversacion: readonly Turn[];
}

export const EMPTY_ELLA: Ella = {
  nombre: null,
  retrato: null,
  observaciones: [],
  temasCerrados: [],
  anteriores: [],
  conversacion: [],
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function idb<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = run(tx.objectStore(STORE));
        request.onsuccess = () => resolve(request.result as T);
        request.onerror = () => reject(request.error);
      }),
  );
}

/**
 * The device key. Generated once, never exported, never sent anywhere.
 * `extractable: false` is the whole point — see the note at the top.
 *
 * The promise is memoised because get-then-generate-then-put spans three
 * transactions with nothing holding the gap. Two saves issued in the same tick
 * would both miss, both generate, and both put: last write wins, and whatever
 * was encrypted under the losing key is unreadable for good — silently, since
 * `loadElla` cannot tell a decrypt failure from an empty vault. It cannot be one
 * transaction instead, because `generateKey` is async and an IndexedDB
 * transaction closes at the end of the tick.
 *
 * ponytail: per-tab. Two tabs opening a keyless vault at once can still race;
 * a Web Lock is the fix if that ever stops being theoretical.
 */
let keyPromise: Promise<CryptoKey> | null = null;

function deviceKey(): Promise<CryptoKey> {
  keyPromise ??= (async () => {
    const existing = await idb<CryptoKey | undefined>('readonly', (s) => s.get(KEY_ID));
    if (existing) return existing;

    const fresh = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    await idb('readwrite', (s) => s.put(fresh, KEY_ID));
    return fresh;
  })().catch((reason: unknown) => {
    // A failed attempt must not be cached, or the vault stays unreadable for
    // the rest of the session over one transient IndexedDB error.
    keyPromise = null;
    throw reason;
  });
  return keyPromise;
}

interface StoredBlob {
  // Pinned to `ArrayBuffer` rather than the default `ArrayBufferLike`: TS 5.7
  // narrowed the typed-array types, and `BufferSource` will not accept a view
  // that might sit on a `SharedArrayBuffer`.
  readonly iv: Uint8Array<ArrayBuffer>;
  readonly ciphertext: ArrayBuffer;
}

/** Never throws. An unreadable vault reads as "he has told us nothing yet". */
export async function loadElla(): Promise<Ella> {
  try {
    const blob = await idb<StoredBlob | undefined>('readonly', (s) => s.get(BLOB_ID));
    if (!blob) return EMPTY_ELLA;

    const key = await deviceKey();
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: blob.iv },
      key,
      blob.ciphertext,
    );
    const parsed = JSON.parse(new TextDecoder().decode(plain)) as Partial<Ella>;
    return {
      nombre: typeof parsed.nombre === 'string' ? parsed.nombre : null,
      retrato: typeof parsed.retrato === 'string' ? parsed.retrato : null,
      observaciones: Array.isArray(parsed.observaciones) ? parsed.observaciones : [],
      temasCerrados: Array.isArray(parsed.temasCerrados) ? parsed.temasCerrados : [],
      anteriores: Array.isArray(parsed.anteriores) ? parsed.anteriores : [],
      conversacion: Array.isArray(parsed.conversacion) ? parsed.conversacion : [],
    };
  } catch {
    return EMPTY_ELLA;
  }
}

export async function saveElla(ella: Ella): Promise<void> {
  try {
    const key = await deviceKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(JSON.stringify(ella)),
    );
    await idb('readwrite', (s) => s.put({ iv, ciphertext } satisfies StoredBlob, BLOB_ID));
  } catch {
    // The session keeps working from memory. Interrupting him to report a
    // storage failure would cost more than the failure does.
  }
}

/** Deletion means deletion: the ciphertext AND the key that could read it. */
export async function clearElla(): Promise<void> {
  // Drop the memoised key too, or the next save re-encrypts under the key this
  // just deleted from disk and nothing could read the result back.
  keyPromise = null;
  try {
    await idb('readwrite', (s) => s.delete(BLOB_ID));
    await idb('readwrite', (s) => s.delete(KEY_ID));
  } catch {
    /* nothing to do */
  }
}
