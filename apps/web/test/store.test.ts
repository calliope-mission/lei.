import { describe, expect, it, vi } from 'vitest';
import { VaultStore } from '../src/store';
import { EMPTY_VAULT, type Vault } from '../src/vault/vault';

/** A store over a controllable load, so the decrypt gap can be held open. */
function harness(stored: Vault = EMPTY_VAULT, readable = true) {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const io = {
    load: vi.fn(async () => {
      await gate;
      return { vault: stored, readable };
    }),
    save: vi.fn(async (_vault: Vault) => true),
    wipe: vi.fn(async () => {}),
  };
  return { store: new VaultStore(io), io, release };
}

const setName = (name: string) => (prev: Vault) => ({ ...prev, name });
const addTip = (tip: string) => (prev: Vault) => ({ ...prev, previousTips: [...prev.previousTips, tip] });

describe('VaultStore', () => {
  it('a write issued before the vault is loaded is replayed onto the loaded value, then saved once', async () => {
    const stored: Vault = { ...EMPTY_VAULT, name: 'Ana', previousTips: ['old'] };
    const { store, io, release } = harness(stored);
    const loading = store.load();

    store.update(addTip('new'));
    expect(store.state.ready).toBe(false);
    expect(store.state.vault.previousTips).toEqual(['new']); // shown at once
    expect(io.save).not.toHaveBeenCalled(); // never encrypts over an unread vault

    release();
    await loading;
    expect(store.state.ready).toBe(true);
    expect(store.state.vault.name).toBe('Ana');
    expect(store.state.vault.previousTips).toEqual(['old', 'new']);
    expect(io.save).toHaveBeenCalledTimes(1);
    expect(io.save.mock.calls[0]?.[0]).toBe(store.state.vault);
  });

  it('a load with nothing queued does not save', async () => {
    const { store, io, release } = harness();
    const loading = store.load();
    release();
    await loading;
    expect(io.save).not.toHaveBeenCalled();
  });

  it('a wipe drops a writer from an earlier generation', async () => {
    const { store, io, release } = harness({ ...EMPTY_VAULT, name: 'Ana' });
    release();
    await store.load();

    const inFlight = store.writer(); // handed to an AI call that takes seconds
    store.wipe();
    inFlight(setName('Ana again'));

    expect(store.state.vault.name).toBeNull();
    expect(io.wipe).toHaveBeenCalledTimes(1);
    expect(io.save).not.toHaveBeenCalled();

    store.writer()(setName('Bea')); // a writer from after the wipe still works
    expect(store.state.vault.name).toBe('Bea');
    expect(io.save).toHaveBeenCalledTimes(1);
  });

  it('a wipe during the load drops the loaded value and the queue', async () => {
    const { store, io, release } = harness({ ...EMPTY_VAULT, name: 'Ana' });
    const loading = store.load();
    store.update(setName('queued'));
    store.wipe();
    release();
    await loading;
    expect(store.state.vault.name).toBeNull();
    expect(store.state.ready).toBe(true);
    expect(io.save).not.toHaveBeenCalled();
  });

  it('writes build on the latest value, never on a caller snapshot', async () => {
    const { store, release } = harness();
    release();
    await store.load();
    const write = store.writer();
    write(addTip('a'));
    write(addTip('b'));
    expect(store.state.vault.previousTips).toEqual(['a', 'b']);
  });

  it('surfaces an unreadable vault', async () => {
    const { store, release } = harness(EMPTY_VAULT, false);
    release();
    await store.load();
    expect(store.state.readable).toBe(false);
  });

  it('notifies subscribers with a new snapshot object on every change', async () => {
    const { store, release } = harness();
    const seen: unknown[] = [];
    store.subscribe(() => seen.push(store.state));
    release();
    await store.load();
    store.update(setName('x'));
    expect(seen.length).toBe(2);
    expect(seen[0]).not.toBe(seen[1]);
  });
});
