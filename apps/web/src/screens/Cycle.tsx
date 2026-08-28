import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  CYCLE_LEN_MAX,
  CYCLE_LEN_MIN,
  PERIOD_LEN_MAX,
  PERIOD_LEN_MIN,
  PHASES,
  clampCycleLen,
  clampPeriodLen,
  isIsoDate,
  phaseRanges,
  type IsoDate,
  type Phase,
} from '@lei/core/cycle';
import { corpus, t, type Lang } from '../i18n';
import { enrollLock, lockEnabled, lockSupported } from '../lock';
import { useVault } from '../store';
import { Arc } from '../ui/Arc';
import { Card } from '../ui/Card';
import { Pill } from '../ui/Pill';
import { ensureConsent } from './Consent';

// v15's moon glyphs: new, waxing crescent, full, waning gibbous.
const MOON: Record<Phase, ReactNode> = {
  menstrual: (
    <>
      <circle cx="24" cy="24" r="18" strokeWidth="1.2" opacity="0.4" />
      <circle cx="24" cy="24" r="14" fill="var(--gold)" opacity="0.85" />
    </>
  ),
  follicular: (
    <>
      <circle cx="24" cy="24" r="18" strokeWidth="1.2" opacity="0.4" />
      <path d="M24 10 A 14 14 0 0 1 24 38 A 9 14 0 0 0 24 10 Z" fill="var(--gold)" opacity="0.85" />
    </>
  ),
  ovulation: (
    <>
      <circle cx="24" cy="24" r="20" strokeWidth="1" opacity="0.3" />
      <circle cx="24" cy="24" r="16" strokeWidth="1.2" opacity="0.5" />
      <circle cx="24" cy="24" r="12" fill="var(--gold)" />
    </>
  ),
  luteal: (
    <>
      <circle cx="24" cy="24" r="18" strokeWidth="1.2" opacity="0.4" />
      <path d="M24 10 A 14 14 0 0 0 24 38 A 9 14 0 0 1 24 10 Z" fill="var(--gold)" opacity="0.85" />
    </>
  ),
};

function Moon({ phase }: { phase: Phase }) {
  return (
    <svg className="moon" viewBox="0 0 48 48" fill="none" stroke="var(--gold)" aria-hidden="true">
      {MOON[phase]}
    </svg>
  );
}

const SAVED_MS = 2000;

export function Cycle({ lang, today }: { lang: Lang; today: IsoDate }) {
  const { vault, ready, update } = useVault();
  const [form, setForm] = useState({ name: '', anchor: '', cycleLen: 28, periodLen: 5 });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (ready) setForm({ name: vault.name ?? '', anchor: vault.anchor ?? '', cycleLen: vault.cycleLen, periodLen: vault.periodLen });
  }, [ready]);

  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(false), SAVED_MS);
    return () => clearTimeout(id);
  }, [saved]);

  async function save(e: FormEvent) {
    e.preventDefault();
    const cycleLen = clampCycleLen(form.cycleLen);
    const periodLen = clampPeriodLen(form.periodLen, cycleLen);
    const anchor = isIsoDate(form.anchor) ? form.anchor : null;
    const name = form.name.trim().slice(0, 40) || null;
    const firstAnchor = anchor !== null && vault.anchor === null;
    // Consent 1 before the first anchor save. "Not now" saves nothing; the app stays usable without a date.
    if (firstAnchor && !(await ensureConsent(vault, 'her-data'))) return;
    const now = new Date().toISOString();
    update((prev) => ({
      ...prev,
      name,
      anchor,
      cycleLen,
      periodLen,
      updatedAt: { ...prev.updatedAt, name: now, anchor: now, cycleLen: now, periodLen: now },
    }));
    setForm((f) => ({ ...f, cycleLen, periodLen }));
    setSaved(true);
    // Lock on by default once her data exists. Best effort: a cancel leaves it off.
    if (firstAnchor && !lockEnabled()) void lockSupported().then((ok) => ok && enrollLock());
  }

  const ranges = phaseRanges(vault.cycleLen, vault.periodLen);
  const phases = corpus[lang].phases.phases;

  return (
    <div className="screen">
      <h1 className="voice title">{t(lang, 'cycle.title')}</h1>

      <form className="form" onSubmit={(e) => void save(e)} noValidate>
        <label className="field">
          <span className="label mono">{t(lang, 'cycle.name')}</span>
          <input
            type="text"
            name="name"
            disabled={!ready}
            maxLength={40}
            autoComplete="off"
            placeholder={t(lang, 'cycle.namePlaceholder')}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="label mono">{t(lang, 'cycle.firstDay')}</span>
          <input type="date" name="anchor" disabled={!ready} max={today} value={form.anchor} onChange={(e) => setForm({ ...form, anchor: e.target.value })} />
        </label>
        <div className="field-row">
          <label className="field">
            <span className="label mono">{t(lang, 'cycle.cycleLen')}</span>
            <span className="with-unit">
              <input
                type="number"
                name="cycleLen"
                disabled={!ready}
                inputMode="numeric"
                min={CYCLE_LEN_MIN}
                max={CYCLE_LEN_MAX}
                value={form.cycleLen}
                onChange={(e) => setForm({ ...form, cycleLen: e.target.valueAsNumber })}
              />
              <span className="unit">{t(lang, 'cycle.days')}</span>
            </span>
          </label>
          <label className="field">
            <span className="label mono">{t(lang, 'cycle.periodLen')}</span>
            <span className="with-unit">
              <input
                type="number"
                name="periodLen"
                disabled={!ready}
                inputMode="numeric"
                min={PERIOD_LEN_MIN}
                max={PERIOD_LEN_MAX}
                value={form.periodLen}
                onChange={(e) => setForm({ ...form, periodLen: e.target.valueAsNumber })}
              />
              <span className="unit">{t(lang, 'cycle.days')}</span>
            </span>
          </label>
        </div>
        <div className="row">
          <Pill type="submit" disabled={!ready}>
            {t(lang, 'actions.save')}
          </Pill>
          <span className="mono muted small" role="status">
            {saved ? t(lang, 'actions.saved') : ''}
          </span>
        </div>
      </form>
      <p className="plain muted small">{t(lang, 'cycle.how')}</p>

      <Arc />

      <h2 className="voice subtitle">{t(lang, 'cycle.aboutTitle')}</h2>
      <p className="plain muted">{t(lang, 'cycle.aboutIntro')}</p>
      {PHASES.map((phase) => (
        <Card key={phase}>
          <div className="phase-head">
            <Moon phase={phase} />
            <div>
              <h3 className="card-title">{phases[phase].name}</h3>
              <div className="mono muted small">
                D{ranges[phase].from}–{ranges[phase].to}
              </div>
            </div>
          </div>
          <p className="card-body">{phases[phase].desc}</p>
          <details className="more">
            <summary>
              <span className="more-open">{t(lang, 'cycle.knowMore')}</span>
              <span className="more-close">{t(lang, 'cycle.showLess')}</span>
            </summary>
            <p className="card-body">{phases[phase].more}</p>
          </details>
        </Card>
      ))}

      <p className="plain muted small">
        {t(lang, 'cycle.stored')} <a href="#settings">{t(lang, 'cycle.privacy')}</a>
      </p>
    </div>
  );
}
