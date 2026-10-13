import { useState } from 'react';
import { t, type Lang } from '../i18n';
import { store } from '../store';
import { restore } from '../vault/recovery';
import { Pill } from '../ui/Pill';

/**
 * The other end of the code: a phone that is signed in but holds no key.
 *
 * A wrong code changes nothing here — `restore` fails closed, and the copy
 * says so rather than guessing at what went wrong, because the two causes (a
 * typo, or a code superseded by "new code" on another phone) have the same
 * remedy: get the current code from the phone that has it.
 */

export interface RestoreProps {
  lang: Lang;
  onRestored: () => void;
}

export function Restore({ lang, onRestored }: RestoreProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = () => {
    setBusy(true);
    setFailed(false);
    void restore(store, code)
      .then((ok) => (ok ? onRestored() : setFailed(true)))
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  return (
    <div className="panel" data-testid="restore">
      <h4 className="plain">{t(lang, 'account.restoreTitle')}</h4>
      <p className="plain muted small">{t(lang, 'account.restoreBody')}</p>
      <label className="plain small">
        <span className="label mono">{t(lang, 'account.restoreCode')}</span>
        <input
          type="text"
          name="restoreCode"
          data-testid="restore-code"
          autoComplete="off"
          spellCheck={false}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </label>
      <div className="row">
        <Pill disabled={busy || code.trim().length === 0} testId="restore-submit" onClick={submit}>
          {t(lang, 'account.restore')}
        </Pill>
      </div>
      {failed && (
        <p className="plain" role="status" data-testid="restore-failed">
          {t(lang, 'account.restoreFailed')}
        </p>
      )}
    </div>
  );
}
