import { useEffect, useState } from 'react';
import { BANDS, bandFor, toEpochDay, type Band, type IsoDate } from '@lei/core/cycle';
import { markShown, pick } from '@lei/core/rotation';
import { TRACE_FEEDBACK, cycleContextOf, errorKey, feedback, generate, personalContextOf, rate, type AiResult } from '../api';
import { corpus, t, type Lang } from '../i18n';
import { local } from '../local';
import { cycleStateOf, useVault } from '../store';
import { Arc } from '../ui/Arc';
import { Card } from '../ui/Card';
import { AiChip, Chip } from '../ui/Chip';
import { Dial } from '../ui/Dial';
import { Pill } from '../ui/Pill';
import { Ring } from '../ui/Ring';
import { RATING_CAP } from '../vault/vault';
import { ensureConsent } from './Consent';

/**
 * What was shown today, kept outside the vault until the day turns. The
 * rotation marks ids as seen only on day change (marking them at once would
 * shrink the unseen set and move today's hero mid-day), so the ids wait here
 * — corpus ids and a date, nothing of hers.
 */
const SHOWN_KEY = 'lei.shown';
interface Shown {
  day: string;
  band: Band;
  ids: string[];
}

function readShown(): Shown | null {
  const raw = local.get(SHOWN_KEY);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<Shown>;
    if (typeof s.day !== 'string' || !(BANDS as readonly unknown[]).includes(s.band) || !Array.isArray(s.ids)) return null;
    return s as Shown;
  } catch {
    return null;
  }
}

function writeShown(s: Shown | null): void {
  // storage blocked: the rotation forgets today, which only risks a repeat
  if (s) local.set(SHOWN_KEY, JSON.stringify(s));
  else local.del(SHOWN_KEY);
}

const moveIds = (lang: Lang, band: Band) => corpus[lang].moves.filter((m) => m.band === band).map((m) => m.id);

/**
 * The band the stored `previousTips` were written in. A new band is a new
 * day for the generator: yesterday's angles are no constraint on today's, so
 * the list starts over. A band name, nothing of hers.
 */
const TIPS_BAND_KEY = 'lei.tipsBand';
const readTipsBand = (): string | null => local.get(TIPS_BAND_KEY);
function writeTipsBand(band: Band): void {
  // storage blocked: the list is reset on the next ask, which only costs variety
  local.set(TIPS_BAND_KEY, band);
}

const TIP_CAP = 12;
const line = (m: { title: string; body: string }) => `${m.title} — ${m.body}`.slice(0, 400);

/** "Energy's dipping — comfort over plans": the clause after the dash is gold. */
function RegisterLine({ text }: { text: string }) {
  const i = text.indexOf(' — ');
  if (i < 0) return <h1 className="register voice" data-testid="register">{text}</h1>;
  return (
    <h1 className="register voice" data-testid="register">
      {text.slice(0, i)}
      <span className="gold"> — {text.slice(i + 3)}</span>
    </h1>
  );
}

export function Today({ lang, today }: { lang: Lang; today: IsoDate }) {
  const { vault, ready, update } = useVault();
  const state = cycleStateOf(vault, today);
  const band = bandFor(state);
  const c = corpus[lang];

  // Yesterday's ids go into the rotation the first time we render a new day (or a new band).
  useEffect(() => {
    if (!ready) return;
    const stored = readShown();
    if (!stored || (stored.day === today && stored.band === band)) return;
    writeShown(null);
    update((prev) => ({ ...prev, rotation: markShown(prev.rotation, stored.band, stored.ids, moveIds(lang, stored.band)) }));
  }, [ready, today, band]);

  const { hero, order } = pick({ ids: moveIds(lang, band), band, todayIso: today, state: vault.rotation });
  const [offset, setOffset] = useState(0);
  useEffect(() => setOffset(0), [today, band]);
  const shownId = order.length ? order[(Math.max(0, order.indexOf(hero)) + offset) % order.length] : undefined;
  const move = c.moves.find((m) => m.id === shownId);
  const heroMove = c.moves.find((m) => m.id === hero);

  // Never generated on load: `ai` is null until he asks.
  const [ai, setAi] = useState<AiResult<'tip'> | { status: 'loading' } | null>(null);
  useEffect(() => setAi(null), [band]);

  const ask = async () => {
    if (!(await ensureConsent(vault, 'her-context-to-ai'))) return;
    setAi({ status: 'loading' });
    const sameBand = readTipsBand() === band;
    const shownGeneric = [...new Set([heroMove, move].filter((m) => m !== undefined).map(line))].slice(0, 2);
    const res = await generate({
      kind: 'tip',
      lang,
      cycle: cycleContextOf(state),
      personal: personalContextOf(vault),
      previous: sameBand ? vault.previousTips.slice(-TIP_CAP) : [],
      shownGeneric,
    });
    setAi(res);
    if (res.status !== 'ok') return;
    const tip = line(res.output);
    update((prev) => ({ ...prev, previousTips: [...(sameBand ? prev.previousTips : []), tip].slice(-TIP_CAP) }));
    writeTipsBand(band);
  };

  useEffect(() => {
    if (!ready || !shownId) return;
    const stored = readShown();
    const ids = stored && stored.day === today && stored.band === band ? stored.ids : [];
    if (!ids.includes(shownId)) writeShown({ day: today, band, ids: [...ids, shownId] });
  }, [ready, today, band, shownId]);

  if (!ready) {
    return (
      <div className="centre">
        <Ring />
      </div>
    );
  }

  const parity = (toEpochDay(today) ?? 0) % 2;
  const register = c.phases.register[band]?.[parity] ?? '';
  const bed = pick({ ids: c.bed.filter((b) => b.band === band).map((b) => b.id), band, todayIso: today, state: vault.rotation });
  const bedLine = c.bed.find((b) => b.id === bed.hero)?.text;
  const phaseLabel = state.status === 'confident' || state.status === 'late' ? c.phases.phases[state.phase].name : '';

  if (state.status === 'invalid') {
    return (
      <div className="screen">
        <p className="plain lead">{t(lang, 'today.invalidCopy')}</p>
        <Pill href="#cycle">{t(lang, 'today.toCycle')}</Pill>
      </div>
    );
  }

  return (
    <div className="screen">
      {state.status === 'confident' && (
        <p className="label mono">
          {vault.name ? t(lang, 'today.header', { name: vault.name, day: state.day }) : t(lang, 'today.headerNoName', { day: state.day })}
        </p>
      )}

      <Dial
        cycleLen={vault.cycleLen}
        periodLen={vault.periodLen}
        day={state.status === 'confident' || state.status === 'late' ? state.day : null}
        phaseLabel={phaseLabel}
        dim={state.status === 'unset' || state.status === 'stale'}
      />

      {state.status === 'late' && (
        <>
          <p className="mono late">{t(lang, 'today.lateLine', { day: state.day, n: state.daysLate })}</p>
          <p className="plain muted">{t(lang, 'today.lateCopy')}</p>
        </>
      )}
      {state.status === 'stale' && (
        <>
          <h2 className="voice title">{t(lang, 'today.staleTitle')}</h2>
          <p className="plain muted">{t(lang, 'today.staleCopy')}</p>
          <Pill href="#cycle">{t(lang, 'today.toCycle')}</Pill>
        </>
      )}
      {state.status === 'unset' && (
        <>
          <h2 className="voice title">{t(lang, 'today.unsetTitle')}</h2>
          <p className="plain muted">{t(lang, 'today.unsetCopy')}</p>
          <Pill href="#cycle">{t(lang, 'today.toCycle')}</Pill>
        </>
      )}

      <RegisterLine text={register} />

      {move && (
        <>
          <Card gradient label={t(lang, 'today.moveLabel')} title={move.title}>
            <p className="card-body">{move.body}</p>
          </Card>
          {order.length > 1 && (
            <div className="row-end">
              <Pill variant="ghost" onClick={() => setOffset((o) => o + 1)}>
                {t(lang, 'actions.another')}
              </Pill>
            </div>
          )}
        </>
      )}

      {(state.status === 'confident' || state.status === 'late') && bedLine && (
        <>
          <Arc />
          <p className="label mono">{t(lang, 'today.bedLabel')}</p>
          <p className="voice bed">{bedLine}</p>
        </>
      )}

      {state.status !== 'unset' && (
        <>
          <Arc />
          <p className="label mono">{t(lang, 'today.forHerLabel')}</p>
          {ai === null && (
            <>
              <p className="plain">{t(lang, vault.portrait ? 'today.forHerIdleWithPortrait' : 'today.forHerIdle')}</p>
              <span data-testid="ask-lei">
                <Pill onClick={ask}>{t(lang, 'actions.askLei')}</Pill>
              </span>
              <p className="plain muted small">{t(lang, 'today.forHerHint')}</p>
            </>
          )}
          {ai?.status === 'loading' && (
            <div className="centre-row">
              <Ring />
              <p className="plain muted small">{t(lang, 'today.askingHint')}</p>
            </div>
          )}
          {ai?.status === 'ok' && (
            <>
              <div data-testid="ai-result">
                <Card>
                  <h2 className="voice subtitle">{ai.output.title}</h2>
                  <p className="card-body">{ai.output.body}</p>
                  <div className="row">
                    {ai.output.tags.slice(0, 2).map((tag) => (
                      <Chip key={tag}>{tag}</Chip>
                    ))}
                    <AiChip lang={lang} />
                  </div>
                </Card>
              </div>
              <Rate key={ai.output.title} lang={lang} tip={ai.output.title} trace={ai.trace} />
              <div className="row-end">
                <Pill variant="ghost" onClick={ask}>
                  {t(lang, 'actions.tryAnother')}
                </Pill>
              </div>
            </>
          )}
          {ai?.status === 'blocked' && (
            <p className="plain" data-testid="ai-blocked">
              {ai.text}
            </p>
          )}
          {ai?.status === 'error' && (
            <>
              <p className="plain muted" data-testid="ai-error" data-code={ai.code}>
                {t(lang, errorKey(ai.code))}
              </p>
              <Pill variant="secondary" onClick={ask}>
                {t(lang, 'actions.retry')}
              </Pill>
            </>
          )}
        </>
      )}
    </div>
  );
}

/**
 * What he made of the tip. The thumb is a literal and goes to the gateway so
 * there is a ratio to look at; the reason is his own words and stays in the
 * vault, on his phone, which the line under the box says plainly. A box whose
 * contents quietly went nowhere would be worse than no box.
 *
 * Keyed on the tip title upstream, so asking for another resets it.
 *
 * On the preview with `--trace` his thumb and his words also go to that tip's
 * trace (`feedback`), and the line under the box says so instead.
 */
function Rate({ lang, tip, trace }: { lang: Lang; tip: string; trace?: string | undefined }) {
  const { update } = useVault();
  const [given, setGiven] = useState<'up' | 'down' | null>(null);
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState(false);

  const keep = (rating: 'up' | 'down', why?: string) =>
    update((prev) => ({
      ...prev,
      ratings: [...prev.ratings, { id: crypto.randomUUID(), at: new Date().toISOString(), rating, tip, ...(why ? { reason: why } : {}) }].slice(-RATING_CAP),
    }));

  const give = (rating: 'up' | 'down') => {
    setGiven(rating);
    void rate(rating);
    if (rating === 'up') {
      if (trace) void feedback(trace, 'up');
      keep('up');
      setSent(true);
    }
  };

  if (sent) {
    return (
      <p className="mono muted small" role="status" data-testid="rate-done">
        {t(lang, 'today.rateThanks')}
      </p>
    );
  }

  return (
    <div data-testid="rate">
      {given === null ? (
        <div className="row">
          <Pill variant="ghost" testId="rate-up" onClick={() => give('up')}>
            {t(lang, 'actions.rateUp')}
          </Pill>
          <Pill variant="ghost" testId="rate-down" onClick={() => give('down')}>
            {t(lang, 'actions.rateDown')}
          </Pill>
        </div>
      ) : (
        <div className="composer">
          <textarea
            rows={2}
            maxLength={500}
            placeholder={t(lang, 'today.rateWhy')}
            aria-label={t(lang, 'today.rateWhy')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <Pill
            testId="rate-send"
            onClick={() => {
              keep('down', reason.trim().slice(0, 500) || undefined);
              if (trace) void feedback(trace, 'down', reason.trim() || undefined);
              setSent(true);
            }}
          >
            {t(lang, 'actions.send')}
          </Pill>
        </div>
      )}
      {given === 'down' && <p className="plain muted small">{t(lang, TRACE_FEEDBACK ? 'today.rateShared' : 'today.rateLocal')}</p>}
    </div>
  );
}
