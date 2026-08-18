import { useState } from 'react';
import { isIsoDate, localToday, toEpochDay, type IsoDate } from '@her/core/cycle';

/**
 * First open. One date, asked for in voice, and the app is useful immediately
 * after — no signup, no tour, no permission wall. That is instant-try.
 *
 * The "ella lo sabe" line is product framing, carried over from
 * `docs/consent-es.md`, not the Art. 9 consent gate. That gate belongs with the
 * first server write and is still a draft pending legal review.
 */

export function Primera({ onSave }: { readonly onSave: (anchor: IsoDate) => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!isIsoDate(value)) {
      setError('Necesito una fecha para poder contar.');
      return;
    }
    const today = localToday();
    const chosen = toEpochDay(value);
    const now = toEpochDay(today);
    if (chosen !== null && now !== null && chosen > now) {
      setError('Esa fecha está en el futuro. Del futuro no sé nada.');
      return;
    }
    setError(null);
    onSave(value);
  }

  return (
    <>
      <p className="voice-lead">Esto funciona con una fecha suya.</p>
      <p className="voice">
        ¿Cuándo le vino la última vez? Si no lo tienes exacto, aproxima. Una fecha aproximada
        me sirve; ninguna, no. Y se corrige en cuanto lo sepas.
      </p>

      <form onSubmit={submit}>
        <label className="field">
          <span className="field-label">Primer día de la última regla</span>
          <input
            type="date"
            value={value}
            max={localToday()}
            onChange={(event) => setValue(event.target.value)}
            aria-describedby={error ? 'primera-error' : undefined}
          />
        </label>
        {error !== null && (
          <p className="field-error" id="primera-error" role="alert">
            {error}
          </p>
        )}
        <div className="controls">
          <button type="submit">Empezar</button>
        </div>
      </form>

      <p className="note">
        Este cuaderno es tuyo, pero habla de ella. Úsalo solo si ella sabe que lo llevas.
        La fecha se queda en este teléfono.
      </p>
    </>
  );
}
