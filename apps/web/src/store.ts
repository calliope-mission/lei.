import { useEffect, useSyncExternalStore } from 'react';
import { computeCycleState, type CycleState, type IsoDate } from '@lei/core/cycle';
import { EMPTY_VAULT, freshVault, loadVault, saveVault, wipeVault, type Vault } from './vault/vault';

/**
 * The vault in memory, with the three guards a store read asynchronously
 * needs. Ported from `main`'s App.tsx, out of React so it can be tested as a
 * class.
 *
 * `latest` is what the newest write built on, which is not what a caller
 * captured before its await — an AI call takes seconds, and in that time he
 * can delete a line or write a portrait on another screen. Writers therefore
 * take `(prev) => next`, never a value; `tests/boundaries.test.ts` enforces it.
 *
 * `queued` holds writes made while the vault is still decrypting. Saving then
 * would encrypt an empty object over a vault nobody has read, and there is no
 * recovery from that. They are applied to the shown value at once and replayed
 * onto the real one when it arrives.
 *
 * `generation` is bumped by a wipe, so a request already in flight when he
 * pressed delete cannot write the vault back afterwards.
 */

export type Updater = (prev: Vault) => Vault;

export interface Snapshot {
  readonly vault: Vault;
  /** The stored vault has been read (or found absent); writes now persist. */
  readonly ready: boolean;
  /** False when a blob exists that this device cannot decrypt. */
  readonly readable: boolean;
}

interface Io {
  load(): Promise<{ vault: Vault; readable: boolean }>;
  save(vault: Vault): Promise<boolean>;
  wipe(): Promise<void>;
}

export class VaultStore {
  private snapshot: Snapshot = { vault: EMPTY_VAULT, ready: false, readable: true };
  private queued: Updater[] | null = [];
  private generation = 0;
  private loading = false;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly io: Io = { load: loadVault, save: saveVault, wipe: wipeVault }) {}

  get state(): Snapshot {
    return this.snapshot;
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  private set(next: Partial<Snapshot>): void {
    this.snapshot = { ...this.snapshot, ...next };
    for (const fn of this.listeners) fn();
  }

  /** Idempotent. A wipe during the load drops the result: the loaded value belongs to a dead generation. */
  async load(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    const gen = this.generation;
    const { vault: stored, readable } = await this.io.load();
    if (gen !== this.generation) return;
    const waiting = this.queued ?? [];
    this.queued = null;
    const merged = waiting.reduce((acc, apply) => apply(acc), stored);
    this.set({ vault: merged, ready: true, readable });
    if (waiting.length > 0) void this.io.save(merged);
  }

  update(apply: Updater): void {
    if (this.queued !== null) {
      this.queued.push(apply);
      this.set({ vault: apply(this.snapshot.vault) });
      return;
    }
    const next = apply(this.snapshot.vault);
    this.set({ vault: next });
    void this.io.save(next);
  }

  /**
   * A writer bound to the current generation. An AI call resolves into the
   * writer it was handed when it started; if a wipe has happened since, that
   * writer is dead and the answer is dropped rather than re-creating the key
   * and writing a vault he was told no longer exists.
   */
  writer(): (apply: Updater) => void {
    const gen = this.generation;
    return (apply) => {
      if (gen === this.generation) this.update(apply);
    };
  }

  wipe(): void {
    this.generation += 1;
    this.queued = null;
    this.set({ vault: freshVault(), ready: true, readable: true });
    void this.io.wipe();
  }
}

export const store = new VaultStore();

export function useVault() {
  const snap = useSyncExternalStore(store.subscribe, () => store.state);
  useEffect(() => {
    void store.load();
  }, []);
  // Rebuilt every render so it carries that render's generation.
  return { ...snap, update: store.writer(), wipe: () => store.wipe() };
}

/** `core` reads no clock, so today is injected here, at the edge. */
export function cycleStateOf(vault: Vault, today: IsoDate): CycleState {
  return computeCycleState({ anchor: vault.anchor, cycleLen: vault.cycleLen, periodLen: vault.periodLen, today });
}
