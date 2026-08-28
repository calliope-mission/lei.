import { useEffect, useState } from 'react';
import { toEpochDay, type IsoDate } from '@lei/core/cycle';
import { corpus, t, type Lang } from '../i18n';
import { useVault } from '../store';
import type { Category, Observation } from '../vault/vault';
import { Arc } from '../ui/Arc';
import { Chip } from '../ui/Chip';
import { Pill } from '../ui/Pill';

const CATEGORIES: readonly Category[] = ['general', 'food', 'music', 'series', 'events', 'surprises', 'memes', 'phrases'];

export function KnowHer({ lang, today }: { lang: Lang; today: IsoDate }) {
  const { vault, ready, update } = useVault();
  const c = corpus[lang];
  const [name, setName] = useState('');
  const [skips, setSkips] = useState(0);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

  useEffect(() => {
    if (ready) setName(vault.name ?? '');
  }, [ready, vault.name]);

  const commitName = () => {
    const next = name.trim().slice(0, 40) || null;
    if (next === vault.name) return;
    update((prev) => ({ ...prev, name: next, updatedAt: { ...prev.updatedAt, name: new Date().toISOString() } }));
  };

  const opener = c.chat.openers[((toEpochDay(today) ?? 0) + skips) % c.chat.openers.length];

  const restart = () =>
    update((prev) => ({ ...prev, chat: [], deleted: [...prev.deleted, ...prev.chat.map((turn) => turn.id)] }));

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
        {vault.chat.map((turn) => (
          <p key={turn.id} className={turn.role === 'her' ? 'turn her voice' : 'turn him plain'}>
            {turn.text}
          </p>
        ))}
        {opener && <p className="turn her voice">{opener}</p>}
      </div>

      <div className="composer">
        <textarea rows={2} disabled placeholder={t(lang, 'knowHer.placeholder')} aria-label={t(lang, 'knowHer.placeholder')} />
        <Pill disabled>{t(lang, 'knowHer.send')}</Pill>
      </div>
      <p className="plain muted small">{t(lang, 'errors.unavailable')}</p>
      <div className="row-between">
        <Pill variant="ghost" onClick={() => setSkips((n) => n + 1)}>
          {t(lang, 'knowHer.skip')}
        </Pill>
        <Pill variant="ghost" disabled={vault.chat.length === 0} onClick={restart}>
          {t(lang, 'knowHer.restart')}
        </Pill>
      </div>

      <Arc />

      <div className="row-between">
        <p className="label mono">{t(lang, 'knowHer.portraitTitle')}</p>
        <Pill variant="ghost" disabled>
          {t(lang, vault.portrait ? 'knowHer.rewritePortrait' : 'knowHer.writePortrait')}
        </Pill>
      </div>
      {vault.portrait && <p className="voice portrait">{vault.portrait}</p>}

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
