import { useState } from 'react';
import { t, type Lang } from '../i18n';
import { Pill } from './Pill';

export type Rating = 'up' | 'down' | null;

/**
 * Thumbs that stay on screen: the pressed one shows pressed, pressing it again
 * takes it back, pressing the other one switches. Down opens "what was wrong?";
 * closing it keeps what he wrote for when he opens it again.
 *
 * `onRate(rating)` fires on every thumb press (null is "taken back");
 * `onRate('down', reason)` fires on Send. `note` is the line under the box.
 */
export function Thumbs({ lang, note, testId, onRate }: { lang: Lang; note: string; testId: string; onRate: (rating: Rating, reason?: string) => void }) {
  const [given, setGiven] = useState<Rating>(null);
  const [reason, setReason] = useState('');
  const [open, setOpen] = useState(false);
  const [thanked, setThanked] = useState(false);

  const press = (rating: 'up' | 'down') => {
    const next = given === rating ? null : rating;
    setGiven(next);
    setOpen(next === 'down');
    setThanked(next === 'up');
    onRate(next);
  };

  return (
    <div data-testid={testId}>
      <div className="row">
        <Pill variant="ghost" testId={`${testId}-up`} pressed={given === 'up'} onClick={() => press('up')}>
          {t(lang, 'actions.rateUp')}
        </Pill>
        <Pill variant="ghost" testId={`${testId}-down`} pressed={given === 'down'} onClick={() => press('down')}>
          {t(lang, 'actions.rateDown')}
        </Pill>
      </div>
      {open && (
        <>
          <div className="composer">
            <textarea
              rows={2}
              maxLength={500}
              autoFocus
              placeholder={t(lang, 'today.rateWhy')}
              aria-label={t(lang, 'today.rateWhy')}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center' })}
            />
            <Pill
              testId={`${testId}-send`}
              onClick={() => {
                onRate('down', reason.trim().slice(0, 500) || undefined);
                setOpen(false);
                setThanked(true);
              }}
            >
              {t(lang, 'actions.send')}
            </Pill>
          </div>
          <p className="plain muted small">{note}</p>
        </>
      )}
      {thanked && (
        <p className="mono muted small" role="status" data-testid={`${testId}-done`}>
          {t(lang, 'today.rateThanks')}
        </p>
      )}
    </div>
  );
}
