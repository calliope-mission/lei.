import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { injectClient } from '../src/session';
import { VaultStore } from '../src/store';
import { EMPTY_VAULT, type Vault } from '../src/vault/vault';
import { forgetKey } from '../src/vault/idb';
import { issueCode, restore } from '../src/vault/recovery';
import { merge, pullVault, pushVault, readVersion, writeVersion } from '../src/vault/sync';
import { fakeSupabase, type FakeServer } from './fake-supabase';

/**
 * The sync layer against a fake PostgREST that honours the compare-and-set:
 * an update whose `.eq('version', n)` misses returns zero rows, exactly as
 * the database does. That is the whole contract the merge hangs from, and it
 * is what `scripts/rls_check.py` proves against the real Postgres.
 */

const observation = (id: string, at: string) => ({ id, text: id, category: 'general' as const, attribution: 'said' as const, source: id, at });

let server: FakeServer;

beforeEach(() => {
  indexedDB = new IDBFactory();
  forgetKey();
  writeVersion(null);
  server = fakeSupabase();
  injectClient(server.client);
});

/** A store whose vault is already loaded, so writes are not queued behind a decrypt. */
async function readyStore(vault: Vault = EMPTY_VAULT): Promise<VaultStore> {
  const store = new VaultStore({
    load: () => Promise.resolve({ vault, readable: true }),
    save: () => Promise.resolve(true),
    wipe: () => Promise.resolve(),
  });
  await store.load();
  return store;
}

describe('merge', () => {
  it('takes the newer scalar by its own stamp, field by field', () => {
    const local: Vault = { ...EMPTY_VAULT, name: 'Ana', portrait: 'local', updatedAt: { name: '2026-08-02', portrait: '2026-08-01' } };
    const remote: Vault = { ...EMPTY_VAULT, name: 'Marta', portrait: 'remote', updatedAt: { name: '2026-08-01', portrait: '2026-08-03' } };
    const out = merge(local, remote);
    expect(out.name).toBe('Ana');
    expect(out.portrait).toBe('remote');
  });

  it('takes a value over an absence when neither side stamped the field', () => {
    // The restore-onto-a-fresh-phone case: the local vault is empty and has
    // stamped nothing, so a blind "local wins" would drop her name.
    const remote: Vault = { ...EMPTY_VAULT, name: 'Ana', portrait: 'hers' };
    expect(merge(EMPTY_VAULT, remote).name).toBe('Ana');
    expect(merge(EMPTY_VAULT, remote).portrait).toBe('hers');
    // With both set and no stamps, local still wins: nothing is lost either way.
    expect(merge({ ...EMPTY_VAULT, name: 'local' }, remote).name).toBe('local');
  });

  it('unions observations by id and loses nothing either device wrote', () => {
    const local: Vault = { ...EMPTY_VAULT, observations: [observation('a', '2026-08-01')] };
    const remote: Vault = { ...EMPTY_VAULT, observations: [observation('b', '2026-08-02')] };
    expect(merge(local, remote).observations.map((o) => o.id).sort()).toEqual(['a', 'b']);
  });

  it('lets a tombstone beat a re-add, in either direction', () => {
    const local: Vault = { ...EMPTY_VAULT, observations: [observation('a', '2026-08-01')], deleted: [] };
    const remote: Vault = { ...EMPTY_VAULT, observations: [], deleted: ['a'] };
    expect(merge(local, remote).observations).toEqual([]);
    expect(merge(remote, local).observations).toEqual([]);
  });
});

describe('the status line', () => {
  it('turns on the moment a version is written, and off again with sign-out', async () => {
    // He ticks "I've saved it" and the row is already his: telling him it is
    // not syncing until some later write would be a lie he can see.
    const { readStatus } = await import('../src/vault/sync');
    expect(readStatus()).toBe('off');
    writeVersion(7);
    expect(readStatus()).toBe('synced');
    writeVersion(null);
    expect(readStatus()).toBe('off');
  });
});

describe('push', () => {
  it('does nothing at all while sync is off', async () => {
    const store = await readyStore();
    expect(await pushVault(store)).toBe(false);
    expect(server.calls.length).toBe(0);
  });

  it('compare-and-set moves the row on and bumps the local version', async () => {
    server.seedRow({ version: 4 });
    writeVersion(4);
    const store = await readyStore({ ...EMPTY_VAULT, name: 'Ana' });
    expect(await pushVault(store)).toBe(true);
    expect(server.row?.version).toBe(5);
    expect(readVersion()).toBe(5);
  });

  it('a conflict pulls, merges and retries once, and the other device’s line survives', async () => {
    // The server moved on with an observation this device has never seen.
    const store = await readyStore({ ...EMPTY_VAULT, observations: [observation('mine', '2026-08-02')] });
    writeVersion(4);
    await server.seedEncrypted({ ...EMPTY_VAULT, observations: [observation('theirs', '2026-08-01')] }, 5);
    expect(await pushVault(store)).toBe(true);
    expect(store.state.vault.observations.map((o) => o.id).sort()).toEqual(['mine', 'theirs']);
    expect(server.row?.version).toBe(6);
    expect(readVersion()).toBe(6);
  });

  it('writes the consent receipts alongside, and never twice', async () => {
    server.seedRow({ version: 1 });
    writeVersion(1);
    const store = await readyStore({ ...EMPTY_VAULT, consents: [{ kind: 'her-data', version: 'v1', at: '2026-08-28T10:00:00.000Z' }] });
    await pushVault(store);
    await pushVault(store);
    expect(server.consents.length).toBe(1);
    expect(server.consents[0]).toMatchObject({ kind: 'her-data', text_version: 'v1' });
    // A receipt is proof that a text was accepted; it carries nothing he wrote.
    expect(JSON.stringify(server.consents)).not.toContain('Ana');
  });

  it('an offline push leaves the version alone, so the next write retries', async () => {
    server.seedRow({ version: 2 });
    writeVersion(2);
    const store = await readyStore();
    server.fail = true;
    expect(await pushVault(store)).toBe(false);
    expect(readVersion()).toBe(2);
  });
});

describe('pull', () => {
  it('merges the server’s newer row into the local vault', async () => {
    const store = await readyStore({ ...EMPTY_VAULT, observations: [observation('mine', '2026-08-02')] });
    writeVersion(1);
    await server.seedEncrypted({ ...EMPTY_VAULT, observations: [observation('theirs', '2026-08-01')] }, 3);
    expect(await pullVault(store)).toBe(true);
    expect(store.state.vault.observations.map((o) => o.id).sort()).toEqual(['mine', 'theirs']);
    expect(readVersion()).toBe(3);
  });

  it('a blob this device cannot open turns sync off rather than overwriting anything', async () => {
    const store = await readyStore({ ...EMPTY_VAULT, name: 'Ana' });
    writeVersion(1);
    server.seedRow({ version: 2, ciphertext: 'deadbeef', iv: '00'.repeat(12) });
    expect(await pullVault(store)).toBe(false);
    expect(readVersion()).toBeNull();
    expect(store.state.vault.name).toBe('Ana');
  });
});

describe('the recovery code', () => {
  it('issues a code the row can be reopened with on another device', async () => {
    server.signIn({ anonymous: false, email: 'him@lei.test' });
    const store = await readyStore({ ...EMPTY_VAULT, name: 'Ana' });
    const issued = await issueCode(store);
    expect(issued?.code).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){5}$/u);
    expect(server.row).not.toBeNull();
    // A second phone: new database, no key, the code is all it has.
    indexedDB = new IDBFactory();
    forgetKey();
    const other = await readyStore();
    writeVersion(null);
    expect(await restore(other, issued!.code)).toBe(true);
    expect(other.state.vault.name).toBe('Ana');
    expect(readVersion()).toBe(issued!.version);
  });

  it('fails closed on a wrong code and changes nothing', async () => {
    server.signIn({ anonymous: false, email: 'him@lei.test' });
    const store = await readyStore({ ...EMPTY_VAULT, name: 'Ana' });
    await issueCode(store);
    indexedDB = new IDBFactory();
    forgetKey();
    const other = await readyStore({ ...EMPTY_VAULT, name: 'local' });
    expect(await restore(other, 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ')).toBe(false);
    expect(other.state.vault.name).toBe('local');
    expect(readVersion()).toBeNull();
  });

  it('is refused to an anonymous device: there is nothing to sync yet', async () => {
    server.signIn({ anonymous: true });
    const store = await readyStore();
    expect(await issueCode(store)).toBeNull();
    expect(server.row).toBeNull();
  });

  it('a new code re-wraps the same vault and supersedes the old one', async () => {
    server.signIn({ anonymous: false, email: 'him@lei.test' });
    const store = await readyStore({ ...EMPTY_VAULT, name: 'Ana' });
    const first = await issueCode(store);
    writeVersion(first!.version);
    const second = await issueCode(store);
    expect(second?.code).not.toBe(first?.code);
    indexedDB = new IDBFactory();
    forgetKey();
    const other = await readyStore();
    expect(await restore(other, first!.code)).toBe(false);
    expect(await restore(other, second!.code)).toBe(true);
    expect(other.state.vault.name).toBe('Ana');
  });
});

describe('the account', () => {
  it('deletes the row and the user through the security-definer function', async () => {
    server.signIn({ anonymous: false, email: 'him@lei.test' });
    server.seedRow({ version: 1 });
    const { deleteAccount } = await import('../src/account');
    await deleteAccount();
    expect(server.rpcCalls).toContain('delete_own_account');
    expect(readVersion()).toBeNull();
  });

  it('signing out keeps the vault and only stops syncing', async () => {
    server.signIn({ anonymous: false, email: 'him@lei.test' });
    writeVersion(3);
    const { signOut } = await import('../src/account');
    await signOut();
    expect(readVersion()).toBeNull();
    expect(server.rpcCalls).not.toContain('delete_own_account');
  });

  it('offers to sign in when the address already has an account', async () => {
    server.signIn({ anonymous: true });
    server.emailExists = true;
    const { startEmailUpgrade } = await import('../src/account');
    expect(await startEmailUpgrade('him@lei.test')).toBe('code');
    expect(server.otpCalls).toEqual(['him@lei.test']);
  });
});

describe('the export', () => {
  it('marks what a model wrote and nothing else', async () => {
    const { exportOf } = await import('../src/vault/export');
    const vault: Vault = {
      ...EMPTY_VAULT,
      portrait: 'a portrait',
      chat: [
        { id: '1', role: 'him', text: 'mine', at: '2026-08-01' },
        { id: '2', role: 'her', text: 'hers', at: '2026-08-01' },
      ],
    };
    const out = exportOf(vault, new Date('2026-08-28T00:00:00Z')) as Record<string, unknown>;
    expect(out['portrait']).toMatchObject({ ai: true });
    const chat = out['chat'] as Record<string, unknown>[];
    expect(chat[0]).not.toHaveProperty('ai');
    expect(chat[1]).toMatchObject({ ai: true });
  });
});

it('seals for the server under the same AAD the device uses', async () => {
  // One string, imported by both, but the round trip is what matters: the
  // device seals with `saveVault` and the server copy must open with the
  // device key. A drift here reads as a wrong recovery code.
  const { saveVault, loadVault } = await import('../src/vault/vault');
  const { sealForServer } = await import('../src/vault/sync');
  const { decodeSealed, VAULT_AAD } = await import('../src/vault/codec');
  const { decrypt } = await import('../src/vault/crypto');
  const { deviceKey } = await import('../src/vault/idb');
  const vault: Vault = { ...EMPTY_VAULT, name: 'Ana' };
  expect(await saveVault(vault)).toBe(true);
  const columns = await sealForServer((await loadVault()).vault);
  const opened = await decrypt<Vault>(await deviceKey(), VAULT_AAD, decodeSealed(columns));
  expect(opened.name).toBe('Ana');
});

// A guard, not a behaviour: the fake would happily accept a bad call.
it('the fake server is actually being used', () => {
  expect(vi.isMockFunction(server.client.rpc)).toBe(true);
});
