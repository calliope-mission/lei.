import { describe, expect, it } from 'vitest';
import {
  decrypt,
  deriveKek,
  encrypt,
  generateLocalKey,
  newRecoveryCode,
  rekey,
  unwrapDek,
  wrapDek,
} from '../src/vault/crypto';

const AAD = 'test.aad';

describe('vault crypto', () => {
  it('round-trips an object under a fresh key', async () => {
    const key = await generateLocalKey();
    const sealed = await encrypt(key, AAD, { name: 'Ana', n: 3 });
    expect(sealed.iv.length).toBe(12);
    expect(await decrypt(key, AAD, sealed)).toEqual({ name: 'Ana', n: 3 });
  });

  it('uses a fresh IV per write and binds the AAD', async () => {
    const key = await generateLocalKey();
    const a = await encrypt(key, AAD, { x: 1 });
    const b = await encrypt(key, AAD, { x: 1 });
    expect(a.iv).not.toEqual(b.iv);
    await expect(decrypt(key, 'other', a)).rejects.toThrow();
  });

  it('the working key is non-extractable', async () => {
    const key = await generateLocalKey();
    expect(key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', key)).rejects.toThrow();
  });

  it('recovery codes are 24 Crockford characters in six groups', () => {
    const code = newRecoveryCode();
    expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/u);
    expect(newRecoveryCode()).not.toBe(code);
  });

  it('rekey: the wrapped DEK unwraps with the code, in any case, and is non-extractable', async () => {
    const { key, wrappedDek, kdfSalt, code } = await rekey();
    expect(key.extractable).toBe(false);
    const sealed = await encrypt(key, AAD, { portrait: 'him, paying attention' });

    const kek = await deriveKek(code.toLowerCase().replaceAll('-', ' '), kdfSalt);
    const restored = await unwrapDek(wrappedDek, kek);
    expect(restored.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', restored)).rejects.toThrow();
    expect(await decrypt(restored, AAD, sealed)).toEqual({ portrait: 'him, paying attention' });
  });

  it('a wrong code fails closed', async () => {
    const { wrappedDek, kdfSalt } = await rekey();
    const wrong = await deriveKek(newRecoveryCode(), kdfSalt);
    await expect(unwrapDek(wrappedDek, wrong)).rejects.toThrow();
  });

  it('a wrong salt fails closed', async () => {
    const { wrappedDek, code } = await rekey();
    const wrong = await deriveKek(code, crypto.getRandomValues(new Uint8Array(16)));
    await expect(unwrapDek(wrappedDek, wrong)).rejects.toThrow();
  });

  it('wrapDek output is iv || ciphertext, 12 + 32 + 16 bytes', async () => {
    const kek = await deriveKek(newRecoveryCode(), crypto.getRandomValues(new Uint8Array(16)));
    const wrapped = await wrapDek(crypto.getRandomValues(new Uint8Array(32)), kek);
    expect(wrapped.length).toBe(60);
  });
});
