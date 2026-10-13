import { useEffect, useState } from 'react';
import { version } from '../../package.json';
import { deleteAccount, isUpgraded, linkGoogle, signOut, startEmailUpgrade, takeGoogleReturn, verifyEmailCode } from '../account';
import { LANG_KEY, LANGS, setLang, t, type Lang, type UiKey } from '../i18n';
import { disableLock, enrollLock, lockEnabled, lockSupported } from '../lock';
import { getUser, onAuthChange, type User } from '../session';
import { store, useVault } from '../store';
import { downloadExport } from '../vault/export';
import { issueCode, type Issued } from '../vault/recovery';
import { fetchRow, useSync, writeVersion } from '../vault/sync';
import { Arc } from '../ui/Arc';
import { Remembered } from './Remembered';
import { Pill } from '../ui/Pill';
import { Recovery } from './Recovery';
import { Restore } from './Restore';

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

/** The sync line. `offline` is not a state of the account, so it borrows the error copy. */
const SYNC_KEY = {
  off: 'account.syncOff',
  syncing: 'account.syncing',
  synced: 'account.synced',
  conflict: 'account.conflict',
  offline: 'errors.offline',
} as const satisfies Record<string, UiKey>;

export interface SettingsProps {
  lang: Lang;
  idleMinutes: number;
  onIdleMinutes: (n: number) => void;
}

export function Settings({ lang, idleMinutes, onIdleMinutes }: SettingsProps) {
  const { vault, wipe } = useVault();
  const sync = useSync();
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(lockEnabled);
  const [confirming, setConfirming] = useState(false);
  const [deleted, setDeleted] = useState(false);

  // Account. `user` is null until the session answers, and again after sign-out.
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [warning, setWarning] = useState(false);

  useEffect(() => {
    // Back from Google. `verify` calls `afterSignIn` inline; this upgrade
    // arrives as a page load, so the same call has to be made here or the
    // account is left with no key work done: no code, no row, no restore.
    const returned = takeGoogleReturn();
    void getUser().then((u) => {
      setUser(u);
      if (!returned) return;
      if (isUpgraded(u)) afterSignIn();
      else setFailed(true);
    });
    return onAuthChange(setUser);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on the mount that may be a return
  }, []);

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
    setBusy(true);
    // The server first: once the local key is gone there is no undoing the
    // row anyway, and `delete_own_account` is what makes "nothing is left" true.
    void deleteAccount()
      .catch(() => {})
      .finally(() => {
        wipe();
        disableLock();
        clearLocal();
        setEnabled(false);
        setConfirming(false);
        setDeleted(true);
        setBusy(false);
      });
  };

  /**
   * Just signed in. A device joining an account that already has a vault must
   * NOT issue a code: that rotates the key and strands the phone holding the
   * old one. It restores instead. Only an account with no row yet — the first
   * device, the moment it upgrades — gets a code.
   */
  const afterSignIn = () => {
    setBusy(true);
    void fetchRow()
      .then((row) => {
        if (row) setRestoring(true);
        else issue();
      })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  /** At upgrade with no row yet, and again for "new code": rekey, write the row, show the code once. */
  const issue = () => {
    setBusy(true);
    setFailed(false);
    setWarning(false);
    void issueCode(store)
      .then((next) => (next ? setIssued(next) : setFailed(true)))
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  const sendCode = () => {
    setBusy(true);
    setFailed(false);
    void startEmailUpgrade(email.trim())
      .then((outcome) => {
        if (outcome === 'code') setSent(true);
        else if (outcome === 'done') afterSignIn();
        else setFailed(true);
      })
      .finally(() => setBusy(false));
  };

  const verify = () => {
    setBusy(true);
    setFailed(false);
    void verifyEmailCode(email.trim(), code)
      .then((ok) => {
        if (!ok) {
          setFailed(true);
          return;
        }
        setSent(false);
        setCode('');
        afterSignIn();
      })
      .finally(() => setBusy(false));
  };

  // "Lock after {n} min idle": the input sits where the placeholder is.
  const [idleBefore, idleAfter] = t(lang, 'settings.lockIdle').split('{n}');
  const links = ['settings.privacy', 'settings.terms', 'settings.forHer', 'settings.subprocessors'] as const;
  const upgraded = isUpgraded(user);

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

        {issued ? (
          <Recovery
            lang={lang}
            code={issued.code}
            onSaved={() => {
              // Only now does this device call itself synced: the code is out of the app.
              writeVersion(issued.version);
              setIssued(null);
            }}
          />
        ) : (
          <>
            {upgraded ? (
              <>
                <p className="plain">{user?.email ?? t(lang, 'account.email')}</p>
                <p className="plain muted small" data-testid="sync-status">
                  {t(lang, SYNC_KEY[sync.status])}
                </p>
                <div className="row">
                  <Pill variant="secondary" disabled={busy} testId="recovery-new" onClick={() => setWarning(true)}>
                    {t(lang, 'recovery.newCode')}
                  </Pill>
                  <Pill variant="ghost" onClick={() => setRestoring((r) => !r)}>
                    {t(lang, 'account.restore')}
                  </Pill>
                  <Pill
                    variant="ghost"
                    testId="account-signout"
                    onClick={() => {
                      void signOut().then(() => setUser(null));
                    }}
                  >
                    {t(lang, 'account.signOut')}
                  </Pill>
                </div>
                {warning && (
                  <div className="confirm">
                    <p className="plain">{t(lang, 'recovery.newCodeWarning')}</p>
                    <div className="row">
                      <Pill disabled={busy} onClick={issue}>
                        {t(lang, 'recovery.newCode')}
                      </Pill>
                      <Pill variant="ghost" onClick={() => setWarning(false)}>
                        {t(lang, 'knowHer.cancelItem')}
                      </Pill>
                    </div>
                  </div>
                )}
                {restoring && <Restore lang={lang} onRestored={() => setRestoring(false)} />}
              </>
            ) : (
              <>
                <p className="plain">{t(lang, 'settings.accountAnon')}</p>
                <p className="plain muted small">{t(lang, 'account.upgradeBody')}</p>
                {sent ? (
                  <div className="row">
                    <input
                      type="text"
                      name="code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      data-testid="account-code"
                      placeholder={t(lang, 'account.codePlaceholder')}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                    <Pill disabled={busy || code.trim().length === 0} testId="account-verify" onClick={verify}>
                      {t(lang, 'account.verify')}
                    </Pill>
                  </div>
                ) : (
                  <div className="row">
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      data-testid="account-email"
                      placeholder={t(lang, 'account.emailPlaceholder')}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    <Pill disabled={busy || !email.includes('@')} testId="account-send-code" onClick={sendCode}>
                      {t(lang, 'account.sendCode')}
                    </Pill>
                  </div>
                )}
                <div className="row">
                  <Pill
                    variant="secondary"
                    disabled={busy}
                    testId="account-google"
                    onClick={() => {
                      setBusy(true);
                      setFailed(false);
                      // On success the page leaves for Google and never resolves here.
                      void linkGoogle().then((ok) => {
                        if (ok) return;
                        setFailed(true);
                        setBusy(false);
                      });
                    }}
                  >
                    {t(lang, 'account.google')}
                  </Pill>
                </div>
              </>
            )}
            {failed && (
              <p className="plain" role="status" data-testid="account-failed">
                {t(lang, 'errors.generic')}
              </p>
            )}
          </>
        )}
      </section>

      <Arc />

      <section>
        <h3 className="label mono">{t(lang, 'settings.lock')}</h3>
        <div className="row">
          <Pill
            variant={enabled ? 'secondary' : 'ghost'}
            pressed={enabled}
            disabled={!supported}
            testId="lock-toggle"
            onClick={() => void toggleLock()}
          >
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

      {/* Next to the export and the delete: the three places he controls what is held. */}
      <section data-testid="remembered">
        <Remembered lang={lang} />
      </section>

      <Arc />

      <section>
        <div className="row">
          <Pill variant="secondary" onClick={() => downloadExport(vault)}>
            {t(lang, 'settings.export')}
          </Pill>
          {!confirming && !deleted && (
            <Pill variant="ghost" testId="delete-all" onClick={() => setConfirming(true)}>
              {t(lang, 'settings.deleteAll')}
            </Pill>
          )}
        </div>
        {confirming && (
          <div className="confirm">
            <p className="plain">{t(lang, 'settings.deleteConfirm')}</p>
            <div className="row">
              <Pill disabled={busy} testId="delete-confirm" onClick={deleteAll}>
                {t(lang, 'settings.deleteAll')}
              </Pill>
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
          {links.map((key) => {
            // The page addressed to her is written and shipped in public/, and
            // it is the Art. 14 measure — it opens. Privacy, terms and the
            // subprocessor list exist as documents in docs/compliance/ but are
            // not published yet: where they live is a deploy decision, so the
            // entries stay visible and inert rather than pointing at a 404.
            const href = key === 'settings.forHer' ? `/for-her/${lang}.html` : undefined;
            return (
              <li key={key}>
                {href ? (
                  <a href={href} target="_blank" rel="noreferrer">
                    {t(lang, key)}
                  </a>
                ) : (
                  <a aria-disabled="true">{t(lang, key)}</a>
                )}
              </li>
            );
          })}
        </ul>
        <p className="mono muted small">
          {t(lang, 'settings.version')} {version}
        </p>
      </section>
    </div>
  );
}
