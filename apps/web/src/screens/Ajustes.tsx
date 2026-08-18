import { useState } from 'react';
import {
  CYCLE_LEN_MAX,
  CYCLE_LEN_MIN,
  PERIOD_LEN_MAX,
  PERIOD_LEN_MIN,
  clampCycleLen,
  clampPeriodLen,
  isIsoDate,
  localToday,
  toEpochDay,
} from '@her/core/cycle';
import type { CycleSettings } from '../store';

/**
 * One date, two lengths, and a way out.
 *
 * Deliberately not a log: there is no list of her past dates here and there
 * will not be one. `brand.md` forbids any screen that reads as a record of her
 * body, and a scrollable history of her periods is exactly that screen, however
 * useful it would be for averaging.
 *
 * "Borrar todo" deletes, with no soft delete and no grace period — the promise
 * `docs/consent-es.md` makes, honoured here before anyone has to enforce it.
 */

export function Ajustes({
  settings,
  onChange,
  onClear,
}: {
  readonly settings: CycleSettings;
  readonly onChange: (next: CycleSettings) => void;
  readonly onClear: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);

  function setAnchor(raw: string) {
    if (raw === '') {
      setError(null);
      onChange({ ...settings, anchor: null });
      return;
    }
    if (!isIsoDate(raw)) {
      setError('Esa fecha no la entiendo.');
      return;
    }
    const chosen = toEpochDay(raw);
    const now = toEpochDay(localToday());
    if (chosen !== null && now !== null && chosen > now) {
      setError('Esa fecha está en el futuro. Del futuro no sé nada.');
      return;
    }
    setError(null);
    onChange({ ...settings, anchor: raw });
  }

  return (
    <>
      <p className="voice-lead">Lo que sé, y de dónde lo saco.</p>

      <label className="field">
        <span className="field-label">Primer día de la última regla</span>
        <input
          type="date"
          value={settings.anchor ?? ''}
          max={localToday()}
          onChange={(event) => setAnchor(event.target.value)}
        />
      </label>
      {error !== null && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <label className="field">
        <span className="field-label">
          Cada cuántos días le viene ({CYCLE_LEN_MIN}–{CYCLE_LEN_MAX})
        </span>
        <input
          type="number"
          inputMode="numeric"
          min={CYCLE_LEN_MIN}
          max={CYCLE_LEN_MAX}
          value={settings.cycleLen}
          onChange={(event) =>
            onChange({ ...settings, cycleLen: clampCycleLen(Number(event.target.value)) })
          }
        />
      </label>

      <label className="field">
        <span className="field-label">
          Cuántos días le dura ({PERIOD_LEN_MIN}–{PERIOD_LEN_MAX})
        </span>
        <input
          type="number"
          inputMode="numeric"
          min={PERIOD_LEN_MIN}
          max={PERIOD_LEN_MAX}
          value={settings.periodLen}
          onChange={(event) =>
            onChange({
              ...settings,
              periodLen: clampPeriodLen(Number(event.target.value), settings.cycleLen),
            })
          }
        />
      </label>

      <p className="note">
        Si no lo sabes exacto, deja lo que hay. Aproximado y honesto vale más que exacto e
        inventado, y esto se corrige solo en cuanto le preguntes.
      </p>

      <section className="section">
        <h2 className="section-label">Borrar</h2>
        {confirmingClear ? (
          <>
            <p className="voice">
              Se borra todo de este teléfono: la fecha, los ajustes, el retrato y cada cosa que
              me has contado de ella. También la clave con la que estaba cifrado, así que no
              queda nada que se pueda volver a leer. No hay papelera.
            </p>
            <div className="controls">
              <button type="button" onClick={onClear}>
                Borrar de verdad
              </button>
              <button type="button" className="quiet" onClick={() => setConfirmingClear(false)}>
                Dejarlo estar
              </button>
            </div>
          </>
        ) : (
          <div className="controls">
            <button type="button" className="quiet" onClick={() => setConfirmingClear(true)}>
              Borrar todo
            </button>
          </div>
        )}
      </section>
    </>
  );
}
