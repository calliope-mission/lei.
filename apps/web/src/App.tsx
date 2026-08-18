import { useEffect, useMemo, useState } from 'react';
import { computeCycleState, localToday, type IsoDate } from '@her/core/cycle';
import { Hoy } from './screens/Hoy';
import { Ajustes } from './screens/Ajustes';
import { Primera } from './screens/Primera';
import { Retrato } from './screens/Retrato';
import { ensureSession, type SessionState } from './session';
import { clearSettings, loadSettings, saveSettings, type CycleSettings } from './store';
import { clearElla, loadElla, saveElla, EMPTY_ELLA, type Ella } from './ella';

type View = 'hoy' | 'retrato' | 'ajustes';

export function App() {
  const [settings, setSettings] = useState<CycleSettings>(loadSettings);
  const [ella, setElla] = useState<Ella>(EMPTY_ELLA);
  const [view, setView] = useState<View>('hoy');
  const [session, setSession] = useState<SessionState>({ status: 'pending' });

  // The session is started but never awaited before paint: the whole static
  // surface works offline and without one. See the note in `session.ts`.
  useEffect(() => {
    let live = true;
    void ensureSession().then((next) => {
      if (live) setSession(next);
    });
    // The vault is decrypted asynchronously; until it resolves the app renders
    // as though he has told it nothing, which is the correct empty state anyway.
    void loadElla().then((stored) => {
      if (live) setElla(stored);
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

  function updateElla(next: Ella) {
    setElla(next);
    void saveElla(next);
  }

  /** Prior tips drive regeneration diversity, so they are kept with the rest. */
  function rememberTip(frase: string) {
    updateElla({ ...ella, anteriores: [frase, ...ella.anteriores].slice(0, 12) });
  }

  function wipe() {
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
              aria-current={view === 'retrato' ? 'page' : undefined}
              onClick={() => setView('retrato')}
            >
              Retrato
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
      {!firstRun && view === 'retrato' && (
        <Retrato cycle={state} ella={ella} onChange={updateElla} />
      )}
      {!firstRun && view === 'ajustes' && (
        <Ajustes settings={settings} onChange={update} onClear={wipe} />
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
