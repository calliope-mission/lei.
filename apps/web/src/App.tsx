import { useEffect, useMemo, useState } from 'react';
import { computeCycleState, localToday, type IsoDate } from '@her/core/cycle';
import { Hoy } from './screens/Hoy';
import { Ajustes } from './screens/Ajustes';
import { Primera } from './screens/Primera';
import { ensureSession, type SessionState } from './session';
import { clearSettings, loadSettings, saveSettings, type CycleSettings } from './store';

type View = 'hoy' | 'ajustes';

export function App() {
  const [settings, setSettings] = useState<CycleSettings>(loadSettings);
  const [view, setView] = useState<View>('hoy');
  const [session, setSession] = useState<SessionState>({ status: 'pending' });

  // The session is started but never awaited before paint: the whole static
  // surface works offline and without one. See the note in `session.ts`.
  useEffect(() => {
    let live = true;
    void ensureSession().then((next) => {
      if (live) setSession(next);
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

  function start(anchor: IsoDate) {
    update({ ...settings, anchor });
  }

  function wipe() {
    clearSettings();
    setSettings(loadSettings());
    setView('hoy');
  }

  const firstRun = settings.anchor === null && view === 'hoy';

  return (
    <main className="page">
      <header className="masthead">
        <h1 className="wordmark">her.</h1>
        {!firstRun && (
          <button
            type="button"
            className="quiet"
            onClick={() => setView(view === 'hoy' ? 'ajustes' : 'hoy')}
          >
            {view === 'hoy' ? 'Ajustes' : 'Hoy'}
          </button>
        )}
      </header>

      {firstRun ? (
        <Primera onSave={start} />
      ) : view === 'hoy' ? (
        <Hoy state={state} />
      ) : (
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
    return <p className="note">Sin conexión. Todo lo de esta pantalla funciona igual.</p>;
  }
  return null;
}
