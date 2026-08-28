import { useEffect, useState } from 'react';
import pkg from '../../package.json';
import { LANGS, setLang, t, type Lang } from '../i18n';
import { disableLock, enrollLock, lockEnabled, lockSupported } from '../lock';
import { useVault } from '../store';
import type { Vault } from '../vault/vault';
import { Arc } from '../ui/Arc';
import { Pill } from '../ui/Pill';

const LANG_KEY = 'lei.lang';

/** Art. 20: the decrypted vault as a file. Generated items carry `ai: true`. */
function exportJson(vault: Vault): void {
  const data = {
    ...vault,
    portrait: vault.portrait === null ? null : { text: vault.portrait, ai: true },
    chat: vault.chat.map((turn) => (turn.role === 'her' ? { ...turn, ai: true } : turn)),
    exportedAt: new Date().toISOString(),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lei-export.json';
  a.click();
  URL.revokeObjectURL(url);
}

/** Everything of ours in localStorage except the language, which is his, not hers. */
function clearLocal(): void {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('lei.') && key !== LANG_KEY) localStorage.removeItem(key);
    }
  } catch {
    // storage blocked: nothing was stored there to remove
  }
}

export interface SettingsProps {
  lang: Lang;
  idleMinutes: number;
  onIdleMinutes: (n: number) => void;
}

export function Settings({ lang, idleMinutes, onIdleMinutes }: SettingsProps) {
  const { vault, wipe } = useVault();
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(lockEnabled);
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    void lockSupported().then(setSupported);
  }, []);

  const toggleLock = async () => {
    if (enabled) {
      disableLock();
      setEnabled(false);
    } else {
      setEnabled(await enrollLock());
    }
  };

  const deleteAll = () => {
    wipe();
    disableLock();
    clearLocal();
    setEnabled(false);
    setConfirming(false);
    setDeleted(true);
  };

  // "Lock after {n} min idle": the input sits where the placeholder is.
  const [idleBefore, idleAfter] = t(lang, 'settings.lockIdle').split('{n}');
  const links = ['settings.privacy', 'settings.terms', 'settings.forHer', 'settings.subprocessors'] as const;

  return (
    <div className="settings">
      <section>
        <h3 className="label mono">{t(lang, 'settings.language')}</h3>
        <div className="row" role="group" aria-label={t(lang, 'settings.language')}>
          {LANGS.map((l) => (
            <Pill key={l} variant={l === lang ? 'secondary' : 'ghost'} pressed={l === lang} onClick={() => setLang(l)}>
              {l}
            </Pill>
          ))}
        </div>
      </section>

      <Arc />

      <section>
        <h3 className="label mono">{t(lang, 'settings.account')}</h3>
        <p className="plain">{t(lang, 'settings.accountAnon')}</p>
        <Pill variant="secondary" disabled>
          {t(lang, 'settings.accountUpgrade')}
        </Pill>
      </section>

      <Arc />

      <section>
        <h3 className="label mono">{t(lang, 'settings.lock')}</h3>
        <div className="row">
          <Pill variant={enabled ? 'secondary' : 'ghost'} pressed={enabled} disabled={!supported} onClick={() => void toggleLock()}>
            {t(lang, enabled ? 'settings.lockOn' : 'settings.lockOff')}
          </Pill>
        </div>
        <p className="plain muted small">{t(lang, supported ? 'settings.lockWhy' : 'lock.unavailable')}</p>
        <label className="plain small idle">
          {idleBefore}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            value={idleMinutes}
            disabled={!supported}
            onChange={(e) => {
              const n = e.target.valueAsNumber;
              if (Number.isFinite(n) && n >= 1) onIdleMinutes(Math.min(60, Math.round(n)));
            }}
          />
          {idleAfter}
        </label>
      </section>

      <Arc />

      <section>
        <div className="row">
          <Pill variant="secondary" onClick={() => exportJson(vault)}>
            {t(lang, 'settings.export')}
          </Pill>
          {!confirming && !deleted && (
            <Pill variant="ghost" onClick={() => setConfirming(true)}>
              {t(lang, 'settings.deleteAll')}
            </Pill>
          )}
        </div>
        {confirming && (
          <div className="confirm">
            <p className="plain">{t(lang, 'settings.deleteConfirm')}</p>
            <div className="row">
              <Pill onClick={deleteAll}>{t(lang, 'settings.deleteAll')}</Pill>
              <Pill variant="ghost" onClick={() => setConfirming(false)}>
                {t(lang, 'knowHer.cancelItem')}
              </Pill>
            </div>
          </div>
        )}
        {deleted && (
          <p className="plain" role="status">
            {t(lang, 'settings.deleteDone')}
          </p>
        )}
      </section>

      <Arc />

      <section>
        <h3 className="label mono">{t(lang, 'settings.about')}</h3>
        <h4 className="plain">{t(lang, 'settings.aiDisclosure')}</h4>
        <p className="plain muted small">{t(lang, 'ai.disclosure')}</p>
        <ul className="links">
          {links.map((key) => (
            <li key={key}>
              {/* Pages arrive in Phase 6; until then the entries are visible and inert. */}
              <a aria-disabled="true">{t(lang, key)}</a>
            </li>
          ))}
        </ul>
        <p className="mono muted small">
          {t(lang, 'settings.version')} {pkg.version}
        </p>
      </section>
    </div>
  );
}
