import { useEffect, useMemo, useRef, useState } from 'react';
import { computeCycleState, localToday, type IsoDate } from '@her/core/cycle';
import { Hoy } from './screens/Hoy';
import { Ajustes } from './screens/Ajustes';
import { Primera } from './screens/Primera';
import { QuienEsElla } from './screens/QuienEsElla';
import { ensureSession, type SessionState } from './session';
import { clearSettings, loadSettings, saveSettings, type CycleSettings } from './store';
import { clearElla, loadElla, saveElla, EMPTY_ELLA, type Ella } from './ella';

type View = 'hoy' | 'ella' | 'ajustes';

export function App() {
  const [settings, setSettings] = useState<CycleSettings>(loadSettings);
  const [ella, setElla] = useState<Ella>(EMPTY_ELLA);
  const [view, setView] = useState<View>('hoy');
  const [session, setSession] = useState<SessionState>({ status: 'pending' });

  /**
   * The vault is the one store read asynchronously, so writing to it needs
   * three guards `settings` does not need.
   *
   * `latest` is what the newest write built on, which is not what a caller
   * captured before its await — an AI call takes seconds, and in that time he
   * can delete a line or write a portrait on another screen.
   *
   * `queued` holds writes made while the vault is still decrypting. Saving then
   * would encrypt an empty object over a vault nobody has read, and the note at
   * the top of `ella.ts` is explicit that there is no recovery from that.
   *
   * `generation` is bumped by a wipe, so a request that was already in flight
   * when he pressed Borrar cannot write the vault back afterwards.
   */
  const latest = useRef<Ella>(EMPTY_ELLA);
  const queued = useRef<((prev: Ella) => Ella)[] | null>([]);
  const generation = useRef(0);

  // The session is started but never awaited before paint: the whole static
  // surface works offline and without one. See the note in `session.ts`.
  useEffect(() => {
    let live = true;
    void ensureSession().then((next) => {
      if (live) setSession(next);
    });
    // The vault is decrypted asynchronously; until it resolves the app renders
    // as though he has told it nothing, which is the correct empty state to
    // *show*. It is not a safe base to write from, so anything he did in the
    // meantime was held back and is replayed onto the real value here.
    const gen = generation.current;
    void loadElla().then((stored) => {
      if (!live || gen !== generation.current) return;
      const waiting = queued.current ?? [];
      queued.current = null;
      const merged = waiting.reduce((acc, apply) => apply(acc), stored);
      latest.current = merged;
      setElla(merged);
      if (waiting.length > 0) void saveElla(merged);
    });
    return () => {
      live = false;
    };
  }, []);

  const state = useMemo(
    () =>
      computeCycleState({
        logs: settings.anchor === null ? [] : [settings.anchor],
        cycleLen: settings.cycleLen,
        periodLen: settings.periodLen,
        // `core` reads no clock, so today is injected here, at the edge.
        today: localToday(),
      }),
    [settings],
  );

  function update(next: CycleSettings) {
    setSettings(next);
    saveSettings(next);
  }

  function updateElla(apply: (prev: Ella) => Ella) {
    if (queued.current !== null) {
      queued.current.push(apply);
      setElla(apply);
      return;
    }
    const next = apply(latest.current);
    latest.current = next;
    setElla(next);
    void saveElla(next);
  }

  /**
   * Rebuilt every render so it carries that render's generation. An AI call
   * resolves into the writer it was handed when it started; if a Borrar has
   * happened since, that writer is dead and the answer is dropped rather than
   * re-creating the key and writing a vault he was told no longer exists.
   */
  const gen = generation.current;
  const onElla = (apply: (prev: Ella) => Ella) => {
    if (gen === generation.current) updateElla(apply);
  };

  /** Prior tips drive regeneration diversity, so they are kept with the rest. */
  function rememberTip(frase: string) {
    onElla((prev) => ({ ...prev, anteriores: [frase, ...prev.anteriores].slice(0, 12) }));
  }

  function wipe() {
    generation.current += 1;
    latest.current = EMPTY_ELLA;
    queued.current = null;
    clearSettings();
    void clearElla();
    setSettings(loadSettings());
    setElla(EMPTY_ELLA);
    setView('hoy');
  }

  const firstRun = settings.anchor === null && view === 'hoy';

  return (
    <main className="page">
      <header className="masthead">
        <h1 className="wordmark">her.</h1>
        {!firstRun && (
          <nav className="nav">
            <button
              type="button"
              className="quiet"
              aria-current={view === 'hoy' ? 'page' : undefined}
              onClick={() => setView('hoy')}
            >
              Hoy
            </button>
            <button
              type="button"
              className="quiet"
              aria-current={view === 'ella' ? 'page' : undefined}
              onClick={() => setView('ella')}
            >
              Quién es ella
            </button>
            <button
              type="button"
              className="quiet"
              aria-current={view === 'ajustes' ? 'page' : undefined}
              onClick={() => setView('ajustes')}
            >
              Ajustes
            </button>
          </nav>
        )}
      </header>

      {firstRun && <Primera onSave={(anchor: IsoDate) => update({ ...settings, anchor })} />}
      {!firstRun && view === 'hoy' && <Hoy state={state} ella={ella} onTip={rememberTip} />}
      {!firstRun && view === 'ella' && (
        <QuienEsElla cycle={state} ella={ella} onElla={onElla} />
      )}
      {!firstRun && view === 'ajustes' && (
        <Ajustes
          settings={settings}
          cycle={state}
          ella={ella}
          onChange={update}
          onElla={onElla}
          onClear={wipe}
        />
      )}

      <div className="spacer" />
      <Footer session={session} />
    </main>
  );
}

/**
 * The session line is not a status indicator for its own sake — it is the one
 * place the app admits it is working without a network, so that "it saved" is
 * never implied when nothing left the device.
 */
function Footer({ session }: { readonly session: SessionState }) {
  if (session.status === 'offline') {
    return <p className="note">Sin conexión. Lo de esta pantalla funciona igual.</p>;
  }
  return null;
}
