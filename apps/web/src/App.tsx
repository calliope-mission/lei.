import { useEffect, useState } from 'react';
import { localToday } from '@lei/core/cycle';
import { pendingGoogle } from './account';
import { LANGS, setLang, t, useLang } from './i18n';
import { lockEnabled, watchIdle } from './lock';
import { Consent, settleConsent, usePendingConsent, withConsent } from './screens/Consent';
import { Cycle } from './screens/Cycle';
import { Disclosure, isDisclosed } from './screens/Disclosure';
import { KnowHer } from './screens/KnowHer';
import { Lock } from './screens/Lock';
import { Settings } from './screens/Settings';
import { cycleStateOf, store, useVault } from './store';
import { startSync } from './vault/sync';
import { Sheet } from './ui/Sheet';
import { Tabs } from './ui/Tabs';
import { Today } from './screens/Today';
import { Wordmark } from './ui/Wordmark';

// Hash id -> ui.json key. Hashes stay lowercase; content keys are camelCase.
const TAB_KEY = { today: 'tabs.today', cycle: 'tabs.cycle', knowher: 'tabs.knowHer' } as const;
const TABS = Object.keys(TAB_KEY) as (keyof typeof TAB_KEY)[];
type Tab = (typeof TABS)[number];
const isTab = (id: string): id is Tab => (TABS as readonly string[]).includes(id);

/** `#settings` opens the sheet over whichever tab was showing; any other hash is a tab. */
interface Route {
  tab: Tab;
  settings: boolean;
}
function routeFrom(prev: Route | null): Route {
  const id = location.hash.slice(1);
  if (id === 'settings') return { tab: prev?.tab ?? 'today', settings: true };
  return { tab: isTab(id) ? id : 'today', settings: false };
}

const IDLE_KEY = 'lei.lockIdle';
const IDLE_DEFAULT = 2;
function readIdle(): number {
  try {
    const n = Number(localStorage.getItem(IDLE_KEY));
    return n >= 1 ? n : IDLE_DEFAULT;
  } catch {
    return IDLE_DEFAULT;
  }
}

/** Today's date, refreshed when the tab comes back and once a minute, so midnight is noticed. */
function useToday() {
  const [today, setToday] = useState(localToday);
  useEffect(() => {
    const tick = () => setToday(localToday());
    const id = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return today;
}

export function App() {
  const lang = useLang();
  const today = useToday();
  const { vault, ready, update } = useVault();
  const consentKind = usePendingConsent();
  const [route, setRoute] = useState<Route>(() => routeFrom(null));
  const [disclosed, setDisclosed] = useState(isDisclosed);
  const [locked, setLocked] = useState(lockEnabled);
  const [idleMinutes, setIdleMinutes] = useState(readIdle);

  useEffect(() => {
    const onHash = () => setRoute((prev) => routeFrom(prev));
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  // Google comes back to the app's root, and the rest of that upgrade — the
  // recovery code, or the restore on a later phone — happens in Settings.
  useEffect(() => {
    if (pendingGoogle()) location.hash = 'settings';
  }, []);

  useEffect(() => watchIdle(idleMinutes, () => lockEnabled() && setLocked(true)), [idleMinutes]);

  // Pull on open and whenever the tab comes back, push 2 s after a local write.
  // It is a no-op until this device holds an account's key, so it costs an
  // anonymous user nothing.
  useEffect(() => startSync(store), []);

  const saveIdle = (n: number) => {
    setIdleMinutes(n);
    try {
      localStorage.setItem(IDLE_KEY, String(n));
    } catch {
      // storage blocked: the default returns next open
    }
  };

  if (!disclosed) return <Disclosure lang={lang} onDone={() => setDisclosed(true)} />;
  if (locked) return <Lock lang={lang} onUnlocked={() => setLocked(false)} />;

  const nextLang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length] ?? 'es';
  const items = TABS.map((id) => ({ id, label: t(lang, TAB_KEY[id]) }));
  const closeSettings = () => {
    location.hash = route.tab;
  };

  const acceptConsent = () => {
    if (consentKind) update(withConsent(consentKind));
    settleConsent(true);
  };

  return (
    <div className="app">
      {consentKind && <Consent lang={lang} kind={consentKind} onAccept={acceptConsent} onDecline={() => settleConsent(false)} />}
      <header className="masthead">
        <Wordmark />
        <div className="row">
          <button type="button" className="lang" onClick={() => setLang(nextLang)}>
            {lang}
          </button>
          <a className="gear" href="#settings" aria-label={t(lang, 'masthead.settings')}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <circle cx="12" cy="12" r="3.2" />
              <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
            </svg>
          </a>
        </div>
      </header>
      <main data-state={ready ? cycleStateOf(vault, today).status : undefined}>
        {route.tab === 'today' && <Today lang={lang} today={today} />}
        {route.tab === 'cycle' && <Cycle lang={lang} today={today} />}
        {route.tab === 'knowher' && <KnowHer lang={lang} today={today} />}
      </main>
      <Tabs items={items} active={route.tab} />
      <Sheet open={route.settings} title={t(lang, 'settings.title')} onClose={closeSettings}>
        <Settings lang={lang} idleMinutes={idleMinutes} onIdleMinutes={saveIdle} />
      </Sheet>
    </div>
  );
}
