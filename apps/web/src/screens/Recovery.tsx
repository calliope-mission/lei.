import { useState } from 'react';
import { t, type Lang } from '../i18n';
import { Pill } from '../ui/Pill';

/**
 * The recovery code, shown once and never again.
 *
 * `issueCode` has already written the wrapped key to the server; what is left
 * is the only part a person has to do. Sync stays off until "I've saved it" —
 * the caller writes the version then — so a man who closes the sheet without
 * reading the code has lost nothing yet: his phone still holds the key, and
 * the next "new code" reissues.
 *
 * The copy says plainly that it cannot be recovered. That sentence is the
 * feature: a service that could mail him the code could read the vault.
 */

export interface RecoveryProps {
  lang: Lang;
  code: string;
  onSaved: () => void;
}

export function Recovery({ lang, code, onSaved }: RecoveryProps) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const copy = () => {
    void navigator.clipboard
      ?.writeText(code)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  };

  return (
    <div className="panel" data-testid="recovery">
      <h4 className="plain">{t(lang, 'recovery.title')}</h4>
      <p className="plain">{t(lang, 'recovery.body')}</p>
      <p className="mono code" data-testid="recovery-code">
        {code}
      </p>
      <div className="row">
        <Pill variant="secondary" testId="recovery-copy" onClick={copy}>
          {t(lang, copied ? 'recovery.copied' : 'recovery.copy')}
        </Pill>
      </div>
      <label className="plain small">
        <input type="checkbox" data-testid="recovery-saved" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        {t(lang, 'recovery.saved')}
      </label>
      <p className="plain muted small">{t(lang, 'recovery.lostBody')}</p>
      <div className="row">
        <Pill disabled={!saved} testId="recovery-done" onClick={onSaved}>
          {t(lang, 'actions.save')}
        </Pill>
      </div>
    </div>
  );
}
