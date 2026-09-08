import type { Sealed } from './crypto';

/**
 * Bytes ↔ what PostgREST speaks. A `bytea` column travels as a hex string
 * prefixed `\x`, both ways, so the four vault columns are encoded here and
 * nowhere else.
 *
 * `VAULT_AAD` is the string every vault blob is sealed under, on the device
 * and on the server alike. It lives here only: a second copy that drifts
 * stops a pushed blob opening on the next device, and the failure looks
 * like a wrong recovery code.
 */

export const VAULT_AAD = 'lei.vault.v1';

export const toHex = (bytes: ArrayBuffer | Uint8Array): string =>
  '\\x' + Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');

export function fromHex(s: string): Uint8Array<ArrayBuffer> {
  const h = s.startsWith('\\x') ? s.slice(2) : s;
  const out = new Uint8Array(h.length >> 1);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export interface BlobColumns {
  readonly ciphertext: string;
  readonly iv: string;
}

export const encodeSealed = (sealed: Sealed): BlobColumns => ({ ciphertext: toHex(sealed.ciphertext), iv: toHex(sealed.iv) });

export const decodeSealed = (row: BlobColumns): Sealed => ({ iv: fromHex(row.iv), ciphertext: fromHex(row.ciphertext).buffer });
