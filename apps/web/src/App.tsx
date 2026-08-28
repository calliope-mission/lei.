import { useEffect, useState } from 'react';
import { LANGS, readLang, saveLang, t, type Lang } from './i18n';
import { Tabs } from './ui/Tabs';
import { Wordmark } from './ui/Wordmark';

// Hash id -> ui.json key. Hashes stay lowercase; content keys are camelCase.
const TAB_KEY = { today: 'tabs.today', cycle: 'tabs.cycle', knowher: 'tabs.knowHer' } as const;
const TABS = Object.keys(TAB_KEY) as (keyof typeof TAB_KEY)[];
type Tab = (typeof TABS)[number];

function tabFromHash(): Tab {
  const id = location.hash.slice(1);
  return (TABS as readonly string[]).includes(id) ? (id as Tab) : 'today';
}

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [lang, setLang] = useState<Lang>(readLang);

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    saveLang(lang);
  }, [lang]);

  const nextLang = LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length] ?? 'es';
  const items = TABS.map((id) => ({ id, label: t(lang, TAB_KEY[id]) }));

  return (
    <div className="app">
      <header className="masthead">
        <Wordmark />
        <button type="button" className="lang" onClick={() => setLang(nextLang)}>
          {lang}
        </button>
      </header>
      <main>
        <h1 className="voice">{t(lang, TAB_KEY[tab])}</h1>
      </main>
      <Tabs items={items} active={tab} />
    </div>
  );
}
