import { beforeEach, describe, expect, it } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { BLOB_ID, KEY_ID, forgetKey, idb } from '../src/vault/idb';
import { CHAT_CAP, EMPTY_VAULT, loadVault, saveVault, wipeVault, type Vault } from '../src/vault/vault';
import type { Sealed } from '../src/vault/crypto';

const named: Vault = { ...EMPTY_VAULT, name: 'Ana', anchor: '2026-08-01', rotation: { ...EMPTY_VAULT.rotation, salt: 'abc' } };

beforeEach(() => {
  // A new database per test, and the memoised key with it.
  indexedDB = new IDBFactory();
  forgetKey();
});

describe('vault', () => {
  it('an absent vault loads empty, readable, with a rotation salt already set', async () => {
    const { vault, readable } = await loadVault();
    expect(readable).toBe(true);
    expect(vault).toMatchObject({ ...EMPTY_VAULT, rotation: expect.objectContaining({ seen: {} }) });
    expect(vault.rotation.salt).toMatch(/^[0-9a-f]{16}$/u);
  });

  it('round-trips through IndexedDB as ciphertext', async () => {
    expect(await saveVault(named)).toBe(true);
    const raw = await idb<Sealed>('readonly', (s) => s.get(BLOB_ID));
    expect(new TextDecoder().decode(raw.ciphertext)).not.toContain('Ana');
    expect((await loadVault()).vault).toEqual(named);
  });

  it('caps the chat at the last 200 turns on save', async () => {
    const chat = Array.from({ length: CHAT_CAP + 5 }, (_, i) => ({ id: String(i), role: 'him' as const, text: 't', at: '' }));
    await saveVault({ ...named, chat });
    const { vault } = await loadVault();
    expect(vault.chat.length).toBe(CHAT_CAP);
    expect(vault.chat[0]?.id).toBe('5');
  });

  it('wipe removes the blob and the key', async () => {
    await saveVault(named);
    await wipeVault();
    expect(await idb('readonly', (s) => s.get(BLOB_ID))).toBeUndefined();
    expect(await idb('readonly', (s) => s.get(KEY_ID))).toBeUndefined();
    expect((await loadVault()).vault.name).toBeNull();
  });

  it('an undecryptable blob reports readable:false and a later save does not overwrite it', async () => {
    await saveVault(named);
    const stored = await idb<Sealed>('readonly', (s) => s.get(BLOB_ID));
    // The key is gone (cleared site data, a rekey that failed half-way): the blob stays.
    await idb('readwrite', (s) => s.delete(KEY_ID));
    forgetKey();

    const { vault, readable } = await loadVault();
    expect(readable).toBe(false);
    expect(vault).toEqual(EMPTY_VAULT);

    expect(await saveVault({ ...EMPTY_VAULT, name: 'nobody' })).toBe(false);
    const after = await idb<Sealed>('readonly', (s) => s.get(BLOB_ID));
    expect(after.ciphertext).toEqual(stored.ciphertext);

    // Deletion is the way out, and it re-opens saves.
    await wipeVault();
    expect(await saveVault(named)).toBe(true);
    expect((await loadVault()).vault.name).toBe('Ana');
  });
});
