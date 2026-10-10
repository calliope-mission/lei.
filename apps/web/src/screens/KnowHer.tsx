import { useState } from 'react';
import { toEpochDay, type IsoDate } from '@lei/core/cycle';
import { TRACE_FEEDBACK, cycleContextOf, errorKey, feedback, generate, personalContextOf, type AiErrorCode } from '../api';
import { corpus, t, type Lang } from '../i18n';
import { local } from '../local';
import { cycleStateOf, useVault } from '../store';
import type { Category, Observation, Turn } from '../vault/vault';
import { AiChip } from '../ui/Chip';
import { Pill } from '../ui/Pill';
import { Ring } from '../ui/Ring';
import { ensureConsent } from './Consent';

const HISTORY = 8;
/** The literal the skip button sends; `extract` answers it with `closeTopic`. */
const SKIP = '(skip)';

const NOTE_KEY = 'lei.storageNoteSeen';
function noteSeen(): boolean {
  return local.get(NOTE_KEY) === '1';
}
function markNoteSeen(): void {
  // storage blocked: shown again next time, which is the safe direction
  local.set(NOTE_KEY, '1');
}

const turn = (role: Turn['role'], text: string): Turn => ({ id: crypto.randomUUID(), role, text, at: new Date().toISOString() });
const closing = (topic: Category | null) => (prev: { closedTopics: readonly Category[] }) =>
  topic && !prev.closedTopics.includes(topic) ? [...prev.closedTopics, topic] : prev.closedTopics;

/**
 * A conversation, and nothing else on the screen.
 *
 * What she learns is stored and never shown back here: a portrait of her, a
 * list of her habits and a counter of both is a file being kept, and it reads
 * that way over his shoulder however warm the lines are. He can see, correct
 * and delete every stored line in Settings, which is where that belongs —
 * `docs/spec-personalization.md` § Layer 2 is the promise, Settings is where
 * it is kept. Her name is edited on Cycle, with the rest of the facts.
 */
export function KnowHer({ lang, today }: { lang: Lang; today: IsoDate }) {
  const { vault, ready, update } = useVault();
  const c = corpus[lang];
  const [skips, setSkips] = useState(0);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ code: AiErrorCode; retry: () => void } | null>(null);
  const [showNote, setShowNote] = useState(() => !noteSeen());
  // Preview tracing only: one id per conversation, and each of her turns' trace.
  // Neither is stored: a reload starts a new thread, which is fine for a test build.
  const [session, setSession] = useState(() => crypto.randomUUID());
  const [traces, setTraces] = useState<Record<string, string>>({});

  const opener = c.chat.openers[((toEpochDay(today) ?? 0) + skips) % c.chat.openers.length] ?? '';
  const lastHer = [...vault.chat].reverse().find((x) => x.role === 'her');

  const restart = () => {
    update((prev) => ({ ...prev, chat: [], deleted: [...prev.deleted, ...prev.chat.map((x) => x.id)] }));
    setSession(crypto.randomUUID());
    setTraces({});
  };

  /** His message goes in, her turn comes back, then the registrar runs silently. */
  const send = async (message: string) => {
    if (!message || busy) return;
    if (!(await ensureConsent(vault, 'her-context-to-ai'))) return;
    setBusy(true);
    setBlocked(null);
    setFailed(null);
    const question = lastHer?.text ?? opener;
    const his = turn('him', message);
    update((prev) => ({ ...prev, chat: [...prev.chat, his] }));
    const rollBack = () =>
      update((prev) => ({ ...prev, chat: prev.chat.filter((x) => x.id !== his.id), deleted: [...prev.deleted, his.id] }));

    const personal = personalContextOf(vault);
    const res = await generate({
      kind: 'chat',
      lang,
      cycle: cycleContextOf(cycleStateOf(vault, today)),
      personal,
      history: vault.chat.slice(-HISTORY).map(({ role, text }) => ({ role, text: text.slice(0, 2000) })),
      message,
    }, session);
    setBusy(false);
    if (res.status === 'blocked') {
      // A floor hit rolls his line out of the transcript: the fixed string is the whole answer.
      rollBack();
      setBlocked(res.text);
      return;
    }
    if (res.status === 'error') {
      rollBack();
      setFailed({ code: res.code, retry: () => void send(message) });
      return;
    }
    if (showNote) {
      markNoteSeen();
      setShowNote(false);
    }
    setDraft('');
    const her = turn('her', res.output.text);
    const herTrace = res.trace;
    if (herTrace) setTraces((prev) => ({ ...prev, [her.id]: herTrace }));
    const chatClose = res.output.closeTopic;
    update((prev) => ({ ...prev, chat: [...prev.chat, her], closedTopics: closing(chatClose)(prev) }));

    // The registrar, and it stays silent: no count, no "added to her profile".
    const extracted = await generate({ kind: 'extract', lang, personal, question: question.slice(0, 400), answer: message }, session);
    if (extracted.status !== 'ok') return;
    const now = new Date().toISOString();
    const fresh: Observation[] = extracted.output.observations.map((o) => ({ ...o, id: crypto.randomUUID(), at: now }));
    update((prev) => ({
      ...prev,
      observations: [...prev.observations, ...fresh],
      closedTopics: closing(extracted.output.closeTopic)(prev),
    }));
  };

  // Before the conversation starts the opener is fixed copy: skipping it costs nothing and asks nobody.
  const skip = () => (vault.chat.length === 0 ? setSkips((n) => n + 1) : void send(SKIP));

  return (
    <div className="screen">
      <h1 className="voice title">{t(lang, 'knowHer.title')}</h1>

      <div className="transcript">
        {vault.chat.length === 0 && <p className="turn her voice">{c.chat.intro}</p>}
        {vault.chat.map((x) =>
          x.role === 'her' ? (
            <div key={x.id}>
              <p className="turn her voice" data-testid="chat-turn" data-role="her">
                {x.text} <AiChip lang={lang} />
              </p>
              {TRACE_FEEDBACK && traces[x.id] && <TurnRate lang={lang} trace={traces[x.id] as string} />}
            </div>
          ) : (
            <p key={x.id} className="turn him plain" data-testid="chat-turn" data-role="him">
              {x.text === SKIP ? t(lang, 'knowHer.skipped') : x.text}
            </p>
          ),
        )}
        {vault.chat.length === 0 && <p className="turn her voice">{opener}</p>}
        {busy && <Ring />}
      </div>

      {blocked && (
        <p className="plain" data-testid="ai-blocked">
          {blocked}
        </p>
      )}
      {failed && (
        <div className="row">
          <p className="plain muted" data-testid="ai-error" data-code={failed.code}>
            {t(lang, errorKey(failed.code))}
          </p>
          <Pill variant="secondary" onClick={failed.retry}>
            {t(lang, 'actions.retry')}
          </Pill>
        </div>
      )}

      {showNote && <p className="plain muted small">{t(lang, 'consent.storageNote')}</p>}
      <div className="composer">
        <textarea
          rows={2}
          maxLength={2000}
          disabled={!ready || busy}
          placeholder={t(lang, 'knowHer.placeholder')}
          aria-label={t(lang, 'knowHer.placeholder')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <span data-testid="chat-send">
          <Pill disabled={!ready || busy || draft.trim() === ''} onClick={() => void send(draft.trim())}>
            {t(lang, 'knowHer.send')}
          </Pill>
        </span>
      </div>
      <div className="row-between">
        <Pill variant="ghost" disabled={busy} onClick={skip}>
          {t(lang, 'knowHer.skip')}
        </Pill>
        <Pill variant="ghost" disabled={vault.chat.length === 0 || busy} onClick={restart}>
          {t(lang, 'knowHer.restart')}
        </Pill>
      </div>
    </div>
  );
}

/**
 * Preview with `--trace` only: his thumb on one of her turns, and on a thumbs
 * down his words, pinned on that turn's trace. Nothing goes in the vault.
 */
function TurnRate({ lang, trace }: { lang: Lang; trace: string }) {
  const [given, setGiven] = useState<'up' | 'down' | null>(null);
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <p className="mono muted small" role="status" data-testid="turn-rate-done">
        {t(lang, 'today.rateThanks')}
      </p>
    );
  }
  if (given === 'down') {
    return (
      <div className="composer" data-testid="turn-rate">
        <textarea
          rows={2}
          maxLength={500}
          placeholder={t(lang, 'today.rateWhy')}
          aria-label={t(lang, 'today.rateWhy')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <Pill
          onClick={() => {
            void feedback(trace, 'down', reason.trim() || undefined);
            setSent(true);
          }}
        >
          {t(lang, 'actions.send')}
        </Pill>
        <p className="plain muted small">{t(lang, 'today.rateShared')}</p>
      </div>
    );
  }
  return (
    <div className="row" data-testid="turn-rate">
      <Pill
        variant="ghost"
        onClick={() => {
          void feedback(trace, 'up');
          setSent(true);
        }}
      >
        {t(lang, 'actions.rateUp')}
      </Pill>
      <Pill variant="ghost" onClick={() => setGiven('down')}>
        {t(lang, 'actions.rateDown')}
      </Pill>
    </div>
  );
}
