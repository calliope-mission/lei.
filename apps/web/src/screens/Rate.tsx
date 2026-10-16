import { useRef } from 'react';
import { TRACE_FEEDBACK, feedback, rate } from '../api';
import { t, type Lang } from '../i18n';
import { useVault } from '../store';
import { Thumbs, type Rating } from '../ui/Thumbs';
import { RATING_CAP, type Rating as Stored } from '../vault/vault';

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
 *
 * Know Her rates her lines with it too (`surface="chat"`): stored the same way,
 * marked, and kept out of the count, which is the tips' ratio.
 */
export function Rate({ lang, tip, trace, surface, testId = 'rate' }: { lang: Lang; tip: string; trace?: string | undefined; surface?: Stored['surface']; testId?: string }) {
  const { update } = useVault();
  // One stored rating per tip: changing his mind replaces it, taking it back removes it.
  // A removed id is tombstoned for sync, so the next thumb gets a fresh one.
  const id = useRef(crypto.randomUUID());

  const onRate = (rating: Rating, why?: string) => {
    // The thumb alone, once per press; Send only adds his words, which stay here.
    if (rating && why === undefined && !surface) void rate(rating);
    if (trace) void feedback(trace, rating ?? 'none', why);
    const mine = id.current;
    if (!rating) id.current = crypto.randomUUID();
    update((prev) => {
      const ratings = prev.ratings.filter((r) => r.id !== mine);
      if (!rating) return { ...prev, ratings, deleted: [...prev.deleted, mine] };
      return { ...prev, ratings: [...ratings, { id: mine, at: new Date().toISOString(), rating, tip, ...(surface && { surface }), ...(why ? { reason: why } : {}) }].slice(-RATING_CAP) };
    });
  };

  return <Thumbs lang={lang} testId={testId} note={t(lang, TRACE_FEEDBACK ? 'today.rateShared' : 'today.rateLocal')} onRate={onRate} />;
}
