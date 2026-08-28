/**
 * The key hierarchy, WebCrypto only. `docs/architecture.md` § Her data.
 *
 * Two kinds of key. The working key (DEK) encrypts the vault and is imported
 * **non-extractable**: `exportKey` rejects, so nothing that reads IndexedDB —
 * devtools, a backup, another script — can read the bytes. The recovery-code
 * KEK wraps a DEK for sync; it is derived, never stored.
 *
 * A non-extractable key can never be wrapped later, which is why `rekey()` is
 * the one routine: the raw DEK bytes exist only inside it, get wrapped and
 * imported, and are zeroed before it returns.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

/** iv (96 bits) + AES-GCM ciphertext, bound to an AAD string the caller owns. */
export interface Sealed {
  // Pinned to `ArrayBuffer` rather than `ArrayBufferLike`: `BufferSource` will
  // not accept a view that might sit on a `SharedArrayBuffer`.
  readonly iv: Uint8Array<ArrayBuffer>;
  readonly ciphertext: ArrayBuffer;
}

const AES = { name: 'AES-GCM', length: 256 } as const;
const IV_BYTES = 12;
const HKDF_INFO = 'lei-kek-v1';

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

async function importDek(raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  try {
    return await crypto.subtle.importKey('raw', raw, AES, false, ['encrypt', 'decrypt']);
  } finally {
    raw.fill(0);
  }
}

/** A fresh local-only working key. The raw bytes are zeroed on the way out. */
export function generateLocalKey(): Promise<CryptoKey> {
  return importDek(random(32));
}

export async function encrypt(key: CryptoKey, aad: string, obj: unknown): Promise<Sealed> {
  const iv = random(IV_BYTES);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(aad) },
    key,
    enc.encode(JSON.stringify(obj)),
  );
  return { iv, ciphertext };
}

/** Rejects on a wrong key, a wrong AAD or a tampered blob — GCM authenticates all three. */
export async function decrypt<T = unknown>(key: CryptoKey, aad: string, blob: Sealed): Promise<T> {
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: blob.iv, additionalData: enc.encode(aad) },
    key,
    blob.ciphertext,
  );
  return JSON.parse(dec.decode(plain)) as T;
}

// Crockford base32: no I, L, O, U, so a code read back over the phone survives.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** 120 random bits as 24 Crockford-base32 characters, grouped XXXX-XXXX-…. */
export function newRecoveryCode(): string {
  const bytes = random(15);
  let bits = 0;
  let acc = 0;
  let out = '';
  for (const b of bytes) {
    acc = (acc << 8) | b;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPHABET[(acc >> bits) & 31];
    }
  }
  return out.match(/.{4}/gu)!.join('-');
}

/** What he typed, canonicalised the way Crockford intends: case, dashes, I/L/O confusions. */
function normaliseCode(code: string): string {
  return code
    .toUpperCase()
    .replace(/[^0-9A-Z]/gu, '')
    .replace(/[IL]/gu, '1')
    .replace(/O/gu, '0');
}

/**
 * KEK = HKDF-SHA256(code, salt, "lei-kek-v1"). HKDF, not PBKDF2: the input is
 * 120 bits of real entropy, so stretching buys nothing and costs a second on a
 * phone.
 */
export async function deriveKek(code: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(normaliseCode(code)), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(HKDF_INFO) },
    base,
    AES,
    false,
    ['encrypt', 'decrypt'],
  );
}

/** iv || AES-GCM(kek, dekRaw), one byte string for the server's `wrapped_dek` column. */
export async function wrapDek(dekRaw: Uint8Array<ArrayBuffer>, kek: CryptoKey): Promise<Uint8Array<ArrayBuffer>> {
  const iv = random(IV_BYTES);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, dekRaw));
  const out = new Uint8Array(IV_BYTES + ct.length);
  out.set(iv);
  out.set(ct, IV_BYTES);
  return out;
}

/** The working key on a new device. Rejects on a wrong code; the raw bytes are zeroed. */
export async function unwrapDek(wrapped: Uint8Array<ArrayBuffer>, kek: CryptoKey): Promise<CryptoKey> {
  const iv = wrapped.slice(0, IV_BYTES);
  const raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, kek, wrapped.slice(IV_BYTES)));
  return importDek(raw);
}

export interface Rekeyed {
  /** The new working key, non-extractable. The caller re-encrypts the vault with it. */
  readonly key: CryptoKey;
  readonly wrappedDek: Uint8Array<ArrayBuffer>;
  readonly kdfSalt: Uint8Array<ArrayBuffer>;
  /** Shown once. The server never sees it. */
  readonly code: string;
}

/**
 * The one routine, used at account upgrade and for "new code". Generates the
 * DEK and the code, wraps the DEK under the code's KEK, imports it
 * non-extractable, zeroes the raw bytes. Re-encrypting and pushing are the
 * caller's steps; this function never sees the vault.
 */
export async function rekey(): Promise<Rekeyed> {
  const dekRaw = random(32);
  const code = newRecoveryCode();
  const kdfSalt = random(16);
  const kek = await deriveKek(code, kdfSalt);
  const wrappedDek = await wrapDek(dekRaw, kek);
  const key = await importDek(dekRaw);
  return { key, wrappedDek, kdfSalt, code };
}
