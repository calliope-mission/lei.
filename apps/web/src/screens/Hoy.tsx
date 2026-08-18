import { PHASE_COPY_ES, STALE_COPY_ES } from '@her/core/content';
import type { CycleState } from '@her/core/cycle';
import { Sugerencia } from './Sugerencia';
import type { Ella } from '../ella';

/**
 * The one screen. Day, phase, what this week asks of him, and the why.
 *
 * No chart, no ring, no progress bar, no droplet, no heart — `brand.md` forbids
 * every visualisation of her cycle, and CLAUDE.md forbids counters and progress
 * anything. Hierarchy is scale and rule, because there is no second colour.
 *
 * Every branch of `CycleState` renders something honest, including the two that
 * admit ignorance. The stale case is the reason `computeCycleState` returns a
 * union at all: v4 always rendered a confident day number, and a confidently
 * wrong day is how an app loses him without anyone noticing.
 */

export function Hoy({
  state,
  ella,
  onTip,
}: {
  readonly state: CycleState;
  readonly ella: Ella;
  readonly onTip: (frase: string) => void;
}) {
  if (state.status === 'stale') {
    return (
      <>
        <p className="voice-lead">{STALE_COPY_ES.titulo}</p>
        <p className="voice">{STALE_COPY_ES.cuerpo}</p>
        <p className="note">
          La última que tengo apuntada es del {formatDate(state.anchor)}. Hace {state.daysSinceAnchor}{' '}
          días.
        </p>
      </>
    );
  }

  if (state.status === 'invalid') {
    return (
      <>
        <p className="voice-lead">Esa fecha no puede ser.</p>
        <p className="voice">
          La que tengo apuntada cae en el futuro, así que no cuento nada hasta que la
          arregles. Está en Ajustes.
        </p>
      </>
    );
  }

  if (state.status === 'unset') {
    return (
      <>
        <p className="voice-lead">Todavía no me has dado una fecha.</p>
        <p className="voice">Sin ella no cuento nada. Está en Ajustes, y es un campo.</p>
      </>
    );
  }

  const copy = PHASE_COPY_ES[state.phase];

  return (
    <>
      <p className="day-label">Hoy</p>
      <p className="day">Día {state.day}</p>
      <p className="phase">{copy.nombre}</p>

      {state.status === 'late' && (
        <p className="note">
          Por mi cuenta se ha pasado {state.daysLate} {state.daysLate === 1 ? 'día' : 'días'}. Por
          sí solo eso no significa nada: significa que mi fecha se está quedando vieja.
          Pregúntale y apúntala.
        </p>
      )}

      <p className="voice-lead">{copy.linea}</p>

      <Sugerencia cycle={state} ella={ella} onTip={onTip} />

      <section className="section">
        <h2 className="section-label">A oscuras</h2>
        <p className="voice">{copy.aOscuras}</p>
      </section>

      <section className="section">
        <details>
          <summary>Por qué</summary>
          <p className="voice">{copy.porQue}</p>
        </details>
      </section>

      {state.status === 'confident' && (
        <p className="note">
          {state.daysToPeriod === 1
            ? 'Si el ciclo va como el tuyo apuntado, mañana le toca.'
            : `Si el ciclo va como lo tienes apuntado, le quedan ${state.daysToPeriod} días.`}
        </p>
      )}
    </>
  );
}

/** `2026-08-18` → `18 de agosto`. Plainly stated, as brand.md asks. */
function formatDate(iso: string): string {
  const months = [
    'enero',
    'febrero',
    'marzo',
    'abril',
    'mayo',
    'junio',
    'julio',
    'agosto',
    'septiembre',
    'octubre',
    'noviembre',
    'diciembre',
  ];
  const [, month, day] = iso.split('-');
  const index = Number(month) - 1;
  const name = months[index];
  if (name === undefined || day === undefined) return iso;
  return `${Number(day)} de ${name}`;
}
