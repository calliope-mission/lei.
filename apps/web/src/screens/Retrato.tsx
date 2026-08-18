import { useState } from 'react';
import type { PersonalizationQuestion } from '@her/core/schemas';
import type { CycleState } from '@her/core/cycle';
import { requestExtraction, requestPortrait, requestQuestion, type AiResult } from '../api';
import type { Ella } from '../ella';

/**
 * The personalization surface — a portrait of him paying attention, never a
 * record of her. `docs/spec-personalization.md` calls this the highest-risk
 * feature in the product, and every choice below is that spec, not a default:
 *
 * - **No form, no completeness meter, no "still missing".** One question at a
 *   time, and the next one only when he asks for it. A queue that advances by
 *   itself is an interview.
 * - **A skip closes the topic permanently** — stored in `temasCerrados`, which
 *   travels to the generator as a hard exclusion. No acknowledgement, no "we can
 *   come back to this", and no replacement question in the same session. Silence
 *   is the respectful response and it is also in character.
 * - **Every stored line is visible and individually deletable**, in plain
 *   language rather than as a JSON dump.
 * - **The privacy sentence appears the first time she asks something personal**,
 *   not buried in a settings page.
 *
 * What this screen still does not have, and it is the important one:
 * `spec-personalization.md` §5 names the **app lock** as the single most
 * important privacy feature in the product, because a device-held key cannot
 * protect anything from someone holding the unlocked phone. That is phase 4.
 * Until it exists, this screen is exactly as private as his lock screen.
 */

type Ask =
  | { readonly kind: 'idle' }
  | { readonly kind: 'asking' }
  | { readonly kind: 'question'; readonly question: PersonalizationQuestion }
  | { readonly kind: 'saving' }
  | { readonly kind: 'failed'; readonly message: string }
  /** After a skip: the thread is closed and nothing replaces it this session. */
  | { readonly kind: 'closed' };

export function Retrato({
  cycle,
  ella,
  onChange,
}: {
  readonly cycle: CycleState;
  readonly ella: Ella;
  readonly onChange: (next: Ella) => void;
}) {
  const [ask, setAsk] = useState<Ask>({ kind: 'idle' });
  const [answer, setAnswer] = useState('');
  const [portrait, setPortrait] = useState<'idle' | 'writing' | 'failed'>('idle');

  async function nextQuestion() {
    setAsk({ kind: 'asking' });
    const result = await requestQuestion(cycle, ella, []);
    if (result.status === 'ok') {
      setAsk({ kind: 'question', question: result.data });
      return;
    }
    setAsk({ kind: 'failed', message: messageOf(result) });
  }

  async function submit(question: PersonalizationQuestion) {
    const raw = answer.trim();
    if (raw === '') return;
    setAsk({ kind: 'saving' });
    setAnswer('');

    const result = await requestExtraction(cycle, ella, question.pregunta, raw);
    if (result.status !== 'ok') {
      setAsk({ kind: 'failed', message: messageOf(result) });
      return;
    }

    const cerrar = result.data.cerrarTema;
    onChange({
      ...ella,
      observaciones: [...ella.observaciones, ...result.data.observaciones],
      temasCerrados:
        cerrar !== null && !ella.temasCerrados.includes(cerrar)
          ? [...ella.temasCerrados, cerrar]
          : ella.temasCerrados,
    });
    setAsk({ kind: 'idle' });
  }

  /** A skip is data. The area closes and nothing takes its place today. */
  function skip(question: PersonalizationQuestion) {
    setAnswer('');
    onChange({
      ...ella,
      temasCerrados: ella.temasCerrados.includes(question.area)
        ? ella.temasCerrados
        : [...ella.temasCerrados, question.area],
    });
    setAsk({ kind: 'closed' });
  }

  async function writePortrait() {
    setPortrait('writing');
    const result = await requestPortrait(cycle, ella);
    if (result.status === 'ok') {
      onChange({ ...ella, retrato: result.data.retrato });
      setPortrait('idle');
      return;
    }
    setPortrait('failed');
  }

  return (
    <>
      <p className="voice-lead">Lo que me vas contando de ella.</p>

      {ella.retrato !== null ? (
        <section className="section">
          <h2 className="section-label">El retrato</h2>
          <p className="voice">{ella.retrato}</p>
        </section>
      ) : (
        <p className="voice">
          Todavía no hay retrato. Se escribe con lo que me cuentes, y lo que me cuentes sale de
          contestar alguna pregunta.
        </p>
      )}

      <section className="section">
        <h2 className="section-label">Una pregunta</h2>

        {ask.kind === 'idle' && (
          <>
            <p className="note">
              Esto se queda en tu teléfono y se guarda cifrado. No sale de aquí, y lo borras
              cuando quieras.
            </p>
            <div className="controls">
              <button type="button" onClick={() => void nextQuestion()}>
                Pregúntame algo
              </button>
            </div>
          </>
        )}

        {ask.kind === 'asking' && <p className="voice pending">Pensando.</p>}
        {ask.kind === 'saving' && <p className="voice pending">Apuntando.</p>}

        {ask.kind === 'closed' && (
          // Deliberately blank of comment. The spec forbids acknowledging a
          // skip, so this says nothing about what just happened.
          <div className="controls">
            <button type="button" className="quiet" onClick={() => setAsk({ kind: 'idle' })}>
              Volver
            </button>
          </div>
        )}

        {ask.kind === 'failed' && (
          <>
            <p className="voice">{ask.message}</p>
            <div className="controls">
              <button type="button" onClick={() => setAsk({ kind: 'idle' })}>
                Dejarlo
              </button>
            </div>
          </>
        )}

        {ask.kind === 'question' && (
          <>
            <p className="voice-lead">{ask.question.pregunta}</p>
            <label className="field">
              <span className="field-label">Lo que quieras, como te salga</span>
              <textarea
                value={answer}
                rows={4}
                maxLength={2000}
                onChange={(event) => setAnswer(event.target.value)}
              />
            </label>
            <div className="controls">
              <button type="button" onClick={() => void submit(ask.question)}>
                Contestar
              </button>
              <button type="button" className="quiet" onClick={() => skip(ask.question)}>
                Ahora no
              </button>
            </div>
          </>
        )}
      </section>

      {ella.observaciones.length > 0 && (
        <section className="section">
          <h2 className="section-label">Lo que has ido contando</h2>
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
                      onChange({
                        ...ella,
                        observaciones: ella.observaciones.filter((_, i) => i !== index),
                      })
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
    </>
  );
}

function messageOf(result: AiResult<unknown>): string {
  if (result.status === 'blocked') return result.response;
  if (result.status === 'error') return result.message;
  return '';
}
