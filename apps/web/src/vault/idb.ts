import { generateLocalKey } from './crypto';

/**
 * The IndexedDB corner of the vault: one database, one store, two keys.
 *
 * `idb()` settles on the *transaction*, not the request. A request can fire
 * `onsuccess` and the transaction still abort afterwards — that is exactly
 * what a quota-exceeded write does — and resolving on the request reports a
 * save that never happened. Rejecting on `onabort` and `onerror` is what turns
 * a silent loss into a rejected promise.
 */

const DB = 'lei.vault';
const STORE = 'v1';
export const KEY_ID = 'dek';
export const BLOB_ID = 'blob';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idb<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error ?? req.error);
      tx.onabort = () => reject(tx.error ?? req.error);
    });
  } finally {
    db.close();
  }
}

/**
 * The device key. Generated once, never exported, never sent anywhere.
 *
 * Memoised because get-then-generate-then-put spans three transactions with
 * nothing holding the gap: two saves in the same tick would both miss, both
 * generate, both put, and whatever was encrypted under the losing key is
 * unreadable for good. A failed attempt is evicted so one transient IndexedDB
 * error does not leave the vault unreadable for the rest of the session.
 *
 * ponytail: per-tab. Two tabs opening a keyless vault at once can still race;
 * a Web Lock is the fix if that ever stops being theoretical.
 */
let keyPromise: Promise<CryptoKey> | null = null;

export function deviceKey(): Promise<CryptoKey> {
  keyPromise ??= (async () => {
    const existing = await idb<CryptoKey | undefined>('readonly', (s) => s.get(KEY_ID));
    if (existing) return existing;
    const fresh = await generateLocalKey();
    await idb('readwrite', (s) => s.put(fresh, KEY_ID));
    return fresh;
  })().catch((reason: unknown) => {
    keyPromise = null;
    throw reason;
  });
  return keyPromise;
}

/** Drop the memoised key: after a wipe, or after a rekey replaced it on disk. */
export function forgetKey(): void {
  keyPromise = null;
}
