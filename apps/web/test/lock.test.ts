import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchIdle } from '../src/lock';

/**
 * The other half of the lock: coming back to a phone left on the counter.
 *
 * The end-to-end suite drives enrolment and the gate with a virtual
 * authenticator; this covers the part that would take a minute of wall clock
 * to observe there. `watchIdle` measures on return rather than by a timer,
 * because a hidden tab's timers are throttled or frozen and the phone's clock
 * is not — so the thing worth pinning is that it reads the clock at the moment
 * the page comes back, and not before.
 *
 * `document` is stubbed rather than pulling in a DOM environment for one
 * function: the whole surface is two listeners and a subtraction.
 */

interface FakeDoc {
  visibilityState: 'visible' | 'hidden';
  addEventListener: (type: string, fn: () => void) => void;
  removeEventListener: (type: string, fn: () => void) => void;
}

function fakeDocument() {
  const listeners = new Set<() => void>();
  const doc: FakeDoc = {
    visibilityState: 'visible',
    addEventListener: (_type, fn) => void listeners.add(fn),
    removeEventListener: (_type, fn) => void listeners.delete(fn),
  };
  const go = (state: 'visible' | 'hidden') => {
    doc.visibilityState = state;
    for (const fn of [...listeners]) fn();
  };
  vi.stubGlobal('document', doc);
  return { go, count: () => listeners.size };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('watchIdle', () => {
  it('locks when he comes back after long enough away', () => {
    vi.useFakeTimers();
    const { go } = fakeDocument();
    const onLock = vi.fn();
    watchIdle(2, onLock);

    go('hidden');
    vi.advanceTimersByTime(2 * 60_000);
    go('visible');
    expect(onLock).toHaveBeenCalledTimes(1);
  });

  it('does not lock when he was away for a moment', () => {
    vi.useFakeTimers();
    const { go } = fakeDocument();
    const onLock = vi.fn();
    watchIdle(2, onLock);

    // Reading a message and coming straight back is not leaving the phone.
    go('hidden');
    vi.advanceTimersByTime(90_000);
    go('visible');
    expect(onLock).not.toHaveBeenCalled();
  });

  it('does not lock on a visibility event that follows no absence', () => {
    vi.useFakeTimers();
    const { go } = fakeDocument();
    const onLock = vi.fn();
    watchIdle(1, onLock);

    // Some browsers fire `visibilitychange` on load; there is no elapsed time
    // to measure, and locking here would gate the app for no reason.
    go('visible');
    expect(onLock).not.toHaveBeenCalled();
  });

  it('measures each absence on its own, not since the first one', () => {
    vi.useFakeTimers();
    const { go } = fakeDocument();
    const onLock = vi.fn();
    watchIdle(2, onLock);

    go('hidden');
    vi.advanceTimersByTime(90_000);
    go('visible');
    go('hidden');
    vi.advanceTimersByTime(90_000);
    go('visible');
    // Two short absences are two short absences, not one long one.
    expect(onLock).not.toHaveBeenCalled();
  });

  it('stops watching when the effect is torn down', () => {
    vi.useFakeTimers();
    const { go, count } = fakeDocument();
    const onLock = vi.fn();
    const stop = watchIdle(1, onLock);
    expect(count()).toBe(1);

    stop();
    expect(count()).toBe(0);
    go('hidden');
    vi.advanceTimersByTime(10 * 60_000);
    go('visible');
    expect(onLock).not.toHaveBeenCalled();
  });
});
