import { useEffect, useState } from 'react';
import { toEpochDay, type IsoDate } from '@lei/core/cycle';
import { cycleContextOf, errorKey, generate, personalContextOf, type AiErrorCode } from '../api';
import { corpus, t, type Lang } from '../i18n';
import { cycleStateOf, useVault } from '../store';
import type { Category, Observation, Turn } from '../vault/vault';
import { Arc } from '../ui/Arc';
import { AiChip, Chip } from '../ui/Chip';
import { Pill } from '../ui/Pill';
import { Ring } from '../ui/Ring';
import { ensureConsent } from './Consent';

const CATEGORIES: readonly Category[] = ['general', 'food', 'music', 'series', 'events', 'surprises', 'memes', 'phrases'];
const HISTORY = 8;
/** The literal the skip button sends; `extract` answers it with `closeTopic`. */
const SKIP = '(skip)';

const NOTE_KEY = 'lei.storageNoteSeen';
function noteSeen(): boolean {
  try {
    return localStorage.getItem(NOTE_KEY) === '1';
  } catch {
    return false;
  }
}
function markNoteSeen(): void {
  try {
    localStorage.setItem(NOTE_KEY, '1');
  } catch {
    // storage blocked: shown again next time, which is the safe direction
  }
}

const turn = (role: Turn['role'], text: string): Turn => ({ id: crypto.randomUUID(), role, text, at: new Date().toISOString() });
const closing = (topic: Category | null) => (prev: { closedTopics: readonly Category[] }) =>
  topic && !prev.closedTopics.includes(topic) ? [...prev.closedTopics, topic] : prev.closedTopics;

export function KnowHer({ lang, today }: { lang: Lang; today: IsoDate }) {
  const { vault, ready, update } = useVault();
  const c = corpus[lang];
  const [name, setName] = useState('');
  const [skips, setSkips] = useState(0);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<'chat' | 'portrait' | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ code: AiErrorCode; retry: () => void } | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const [showNote, setShowNote] = useState(() => !noteSeen());

  useEffect(() => {
    if (ready) setName(vault.name ?? '');
  }, [ready, vault.name]);

  const commitName = () => {
    const next = name.trim().slice(0, 40) || null;
    if (next === vault.name) return;
    update((prev) => ({ ...prev, name: next, updatedAt: { ...prev.updatedAt, name: new Date().toISOString() } }));
  };

  const opener = c.chat.openers[((toEpochDay(today) ?? 0) + skips) % c.chat.openers.length] ?? '';
  const lastHer = [...vault.chat].reverse().find((x) => x.role === 'her');

  const restart = () =>
    update((prev) => ({ ...prev, chat: [], deleted: [...prev.deleted, ...prev.chat.map((x) => x.id)] }));

  /** His message goes in, her turn comes back, then the registrar runs silently. */
  const send = async (message: string) => {
    if (!message || busy) return;
    if (!(await ensureConsent(vault, 'her-context-to-ai'))) return;
    setBusy('chat');
    setBlocked(null);
    setFailed(null);
    setAdded(null);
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
    });
    setBusy(null);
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
    const chatClose = res.output.closeTopic;
    update((prev) => ({ ...prev, chat: [...prev.chat, her], closedTopics: closing(chatClose)(prev) }));

    const extracted = await generate({ kind: 'extract', lang, personal, question: question.slice(0, 400), answer: message });
    if (extracted.status !== 'ok') return;
    const now = new Date().toISOString();
    const fresh: Observation[] = extracted.output.observations.map((o) => ({ ...o, id: crypto.randomUUID(), at: now }));
    update((prev) => ({
      ...prev,
      observations: [...prev.observations, ...fresh],
      closedTopics: closing(extracted.output.closeTopic)(prev),
    }));
    if (fresh.length > 0) setAdded(fresh.length);
  };

  // Before the conversation starts the opener is fixed copy: skipping it costs nothing and asks nobody.
  const skip = () => (vault.chat.length === 0 ? setSkips((n) => n + 1) : void send(SKIP));

  const writePortrait = async () => {
    if (busy) return;
    if (!(await ensureConsent(vault, 'her-context-to-ai'))) return;
    setBusy('portrait');
    setBlocked(null);
    setFailed(null);
    const res = await generate({ kind: 'portrait', lang, personal: personalContextOf(vault) });
    setBusy(null);
    if (res.status === 'blocked') return setBlocked(res.text);
    if (res.status === 'error') return setFailed({ code: res.code, retry: () => void writePortrait() });
    const text = res.output.text;
    update((prev) => ({ ...prev, portrait: text, updatedAt: { ...prev.updatedAt, portrait: new Date().toISOString() } }));
  };

  const saveEdit = () => {
    if (!editing) return;
    const { id, text } = editing;
    const clean = text.trim().slice(0, 200);
    if (clean) {
      update((prev) => ({
        ...prev,
        observations: prev.observations.map((o) => (o.id === id ? { ...o, text: clean } : o)),
        updatedAt: { ...prev.updatedAt, [`observation:${id}`]: new Date().toISOString() },
      }));
    }
    setEditing(null);
  };

  const remove = (id: string) =>
    update((prev) => ({
      ...prev,
      observations: prev.observations.filter((o) => o.id !== id),
      deleted: [...prev.deleted, id],
    }));

  const grouped = CATEGORIES.map((cat) => [cat, vault.observations.filter((o) => o.category === cat)] as const).filter(
    ([, items]) => items.length > 0,
  );

  return (
    <div className="screen">
      <h1 className="voice title">{t(lang, 'knowHer.title')}</h1>
      <label className="field">
        <span className="label mono">{t(lang, 'cycle.name')}</span>
        <input
          type="text"
          maxLength={40}
          autoComplete="off"
          placeholder={t(lang, 'cycle.namePlaceholder')}
          value={name}
          disabled={!ready}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
        />
      </label>

      <div className="transcript">
        {vault.chat.length === 0 && <p className="turn her voice">{c.chat.intro}</p>}
        {vault.chat.map((x) =>
          x.role === 'her' ? (
            <p key={x.id} className="turn her voice" data-testid="chat-turn" data-role="her">
              {x.text} <AiChip lang={lang} />
            </p>
          ) : (
            <p key={x.id} className="turn him plain" data-testid="chat-turn" data-role="him">
              {x.text === SKIP ? t(lang, 'knowHer.skipped') : x.text}
            </p>
          ),
        )}
        {vault.chat.length === 0 && <p className="turn her voice">{opener}</p>}
        {busy === 'chat' && <Ring />}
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
      {added !== null && (
        <p className="mono muted small" role="status">
          {t(lang, 'knowHer.addedToProfile', { n: added })}
        </p>
      )}

      {showNote && <p className="plain muted small">{t(lang, 'consent.storageNote')}</p>}
      <div className="composer">
        <textarea
          rows={2}
          maxLength={2000}
          disabled={!ready || busy !== null}
          placeholder={t(lang, 'knowHer.placeholder')}
          aria-label={t(lang, 'knowHer.placeholder')}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <span data-testid="chat-send">
          <Pill disabled={!ready || busy !== null || draft.trim() === ''} onClick={() => void send(draft.trim())}>
            {t(lang, 'knowHer.send')}
          </Pill>
        </span>
      </div>
      <div className="row-between">
        <Pill variant="ghost" disabled={busy !== null} onClick={skip}>
          {t(lang, 'knowHer.skip')}
        </Pill>
        <Pill variant="ghost" disabled={vault.chat.length === 0 || busy !== null} onClick={restart}>
          {t(lang, 'knowHer.restart')}
        </Pill>
      </div>

      <Arc />

      <div className="row-between">
        <p className="label mono">{t(lang, 'knowHer.portraitTitle')}</p>
        <span data-testid="portrait-write">
          <Pill variant="ghost" disabled={!ready || busy !== null || vault.observations.length === 0} onClick={() => void writePortrait()}>
            {t(lang, vault.portrait ? 'knowHer.rewritePortrait' : 'knowHer.writePortrait')}
          </Pill>
        </span>
      </div>
      {busy === 'portrait' && <Ring />}
      {vault.portrait ? (
        <p className="voice portrait" data-testid="portrait">
          {vault.portrait} <AiChip lang={lang} />
        </p>
      ) : (
        <p className="plain muted small">{t(lang, 'knowHer.portraitEmpty')}</p>
      )}

      <Arc />

      <p className="label mono">{t(lang, 'knowHer.toldTitle', { n: vault.observations.length })}</p>
      {grouped.length === 0 && <p className="plain muted">{t(lang, 'knowHer.noItems')}</p>}
      {grouped.map(([cat, items]) => (
        <section key={cat} className="told-group">
          <h3 className="mono muted small">{t(lang, `knowHer.categories.${cat}`)}</h3>
          {items.map((o) =>
            editing?.id === o.id ? (
              <div key={o.id} className="told-item">
                <textarea
                  rows={2}
                  maxLength={200}
                  value={editing.text}
                  aria-label={t(lang, 'knowHer.edit')}
                  onChange={(e) => setEditing({ id: o.id, text: e.target.value })}
                />
                <div className="row">
                  <Pill variant="secondary" onClick={saveEdit}>
                    {t(lang, 'knowHer.saveItem')}
                  </Pill>
                  <Pill variant="ghost" onClick={() => setEditing(null)}>
                    {t(lang, 'knowHer.cancelItem')}
                  </Pill>
                </div>
              </div>
            ) : (
              <ObservationLine key={o.id} lang={lang} o={o} onEdit={() => setEditing({ id: o.id, text: o.text })} onDelete={() => remove(o.id)} />
            ),
          )}
        </section>
      ))}
    </div>
  );
}

function ObservationLine({ lang, o, onEdit, onDelete }: { lang: Lang; o: Observation; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="told-item">
      <p className="plain">
        {o.text} <Chip>{t(lang, o.attribution === 'said' ? 'knowHer.saidTag' : 'knowHer.inferredTag')}</Chip>
      </p>
      {o.source && <p className="mono muted small">{o.source}</p>}
      <div className="row">
        <Pill variant="ghost" onClick={onEdit}>
          {t(lang, 'knowHer.edit')}
        </Pill>
        <Pill variant="ghost" onClick={onDelete}>
          {t(lang, 'knowHer.delete')}
        </Pill>
      </div>
    </div>
  );
}
