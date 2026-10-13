import { useState } from 'react';
import { CategorySchema } from '@lei/core/wire';
import { t, type Lang } from '../i18n';
import { useVault } from '../store';
import type { Category, Observation } from '../vault/vault';
import { Chip } from '../ui/Chip';
import { Pill } from '../ui/Pill';

const CATEGORIES: readonly Category[] = CategorySchema.options;

/**
 * Everything the app has stored about her, line by line, with his phrase
 * beside it and a way to correct or delete each one.
 *
 * It lives in Settings rather than on Know Her: the conversation is the
 * product and a list of her habits under it reads as a file being kept.
 * `docs/spec-personalization.md` § Layer 2 promises he can see where each line
 * came from and decide what is deleted — this screen is where that is kept.
 */
export function Remembered({ lang }: { lang: Lang }) {
  const { vault, update } = useVault();
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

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
    <>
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
    </>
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
