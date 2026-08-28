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
  type CycleState,
} from '@her/core/cycle';
import { requestPortrait } from '../api';
import type { Ella } from '../ella';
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
  cycle,
  ella,
  onChange,
  onElla,
  onClear,
}: {
  readonly settings: CycleSettings;
  readonly cycle: CycleState;
  readonly ella: Ella;
  readonly onChange: (next: CycleSettings) => void;
  readonly onElla: (apply: (prev: Ella) => Ella) => void;
  readonly onClear: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [portrait, setPortrait] = useState<'idle' | 'writing' | 'failed'>('idle');

  async function writePortrait() {
    setPortrait('writing');
    const result = await requestPortrait(cycle, ella);
    if (result.status === 'ok') {
      onElla((prev) => ({ ...prev, retrato: result.data.retrato }));
      setPortrait('idle');
      return;
    }
    setPortrait('failed');
  }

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

      {/*
        The portrait and the stored lines live here rather than on the
        conversation screen: this is where he comes to inspect and correct, and
        `spec-personalization.md` §6 is the reason both are visible at all — it
        is the real privacy guarantee, it is how a wrong extraction gets fixed,
        and it is the one screen he might one day show her.
      */}
      {ella.retrato !== null && (
        <section className="section">
          <h2 className="section-label">El retrato</h2>
          <p className="voice">{ella.retrato}</p>
        </section>
      )}

      {ella.observaciones.length > 0 && (
        <section className="section">
          <h2 className="section-label">Lo que le has ido contando</h2>
          <ul className="observaciones">
            {ella.observaciones.map((observacion, index) => (
              <li key={`${observacion.texto}-${index}`}>
                <p className="voice">{observacion.texto}</p>
                <div className="observacion-pie">
                  <span className="note">
                    {observacion.atribucion === 'dicho' ? 'Me lo contaste tú' : 'Lo deduje yo'}
                  </span>
                  <button
                    type="button"
                    className="quiet"
                    onClick={() =>
                      onElla((prev) => ({
                        ...prev,
                        observaciones: prev.observaciones.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="controls">
            <button type="button" onClick={() => void writePortrait()}>
              {ella.retrato === null ? 'Escribir el retrato' : 'Rehacer el retrato'}
            </button>
          </div>
          {portrait === 'writing' && <p className="voice pending">Escribiendo.</p>}
          {portrait === 'failed' && (
            <p className="voice">No ha salido. Vuelve a pedirlo en un momento.</p>
          )}
        </section>
      )}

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
