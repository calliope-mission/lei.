import { useState } from 'react';
import type { Tip } from '@her/core/schemas';
import type { CycleState } from '@her/core/cycle';
import { requestTip, type AiResult } from '../api';
import type { Ella } from '../ella';

/**
 * The generated suggestion — one of the five AI functions, and the first one the
 * UI reaches.
 *
 * Asked for, never pushed. Nothing is generated on load: a tip that appears by
 * itself every morning is a notification habit, and this is a notebook he opens
 * when something feels off. It also keeps the quota his to spend.
 *
 * Prior tips travel with each request so the generator is told to change angle,
 * sense and scale — which is why "Otra" produces a different suggestion rather
 * than a paraphrase of the last one.
 */

type State =
  | { readonly kind: 'idle' }
  | { readonly kind: 'asking' }
  | { readonly kind: 'done'; readonly result: AiResult<Tip> };

export function Sugerencia({
  cycle,
  ella,
  onTip,
}: {
  readonly cycle: CycleState;
  readonly ella: Ella;
  readonly onTip: (frase: string) => void;
}) {
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function ask() {
    setState({ kind: 'asking' });
    const result = await requestTip(cycle, ella, ella.anteriores);
    if (result.status === 'ok') onTip(result.data.frase);
    setState({ kind: 'done', result });
  }

  return (
    <section className="section">
      <h2 className="section-label">Para hoy</h2>

      {state.kind === 'idle' && (
        <>
          <p className="voice">
            {ella.retrato === null
              ? 'Puedo darte algo para hoy con lo que sé del día. Cuanto más me cuentes de ella, menos genérico será.'
              : 'Puedo darte algo para hoy, con lo que me has contado de ella.'}
          </p>
          <div className="controls">
            <button type="button" onClick={() => void ask()}>
              Dame algo para hoy
            </button>
          </div>
        </>
      )}

      {state.kind === 'asking' && <p className="voice pending">Pensando.</p>}

      {state.kind === 'done' && <Resultado result={state.result} onRetry={() => void ask()} />}
    </section>
  );
}

function Resultado({
  result,
  onRetry,
}: {
  readonly result: AiResult<Tip>;
  readonly onRetry: () => void;
}) {
  if (result.status === 'blocked') {
    // Verbatim. No restyling, no wrapper in character, no softening.
    return <p className="voice plain">{result.response}</p>;
  }

  if (result.status === 'error') {
    return (
      <>
        <p className="voice">{result.message}</p>
        <div className="controls">
          <button type="button" onClick={onRetry}>
            Probar otra vez
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <p className="voice-lead">{result.data.frase}</p>
      <p className="voice">{result.data.apoyo}</p>
      <div className="controls">
        <button type="button" className="quiet" onClick={onRetry}>
          Otra
        </button>
      </div>
    </>
  );
}
