import { useEffect, useRef, useState } from 'react';
import { CHAT_INTRO_ES, CHAT_OPENERS_ES, CHAT_PLACEHOLDER_ES } from '@her/core/content';
import type { CycleState } from '@her/core/cycle';
import { requestChat, requestExtraction } from '../api';
import type { Ella, Turn } from '../ella';

/**
 * The conversation. Free writing, not a questionnaire.
 *
 * `spec-personalization.md` §1 is explicit that elicitation lives in chat and
 * that a question is only allowed when it follows from what he just said. The
 * earlier one-question-at-a-time version technically obeyed that and still felt
 * like an interview, which is the failure the spec warns about by name: he can
 * feel the difference between curiosity and harvesting even when he cannot name
 * it. So he sets the pace and writes what he likes; she answers, and asks at
 * most one thing per turn, out of what he just wrote.
 *
 * Extraction runs silently after each exchange. Nothing about the portrait or
 * the stored observations appears here — that all lives in Ajustes, where he
 * goes to inspect and delete rather than to talk. A screen that showed its own
 * note-taking while he was mid-sentence would be a log of her wearing a
 * conversation's clothes.
 */

export function QuienEsElla({
  cycle,
  ella,
  onElla,
}: {
  readonly cycle: CycleState;
  readonly ella: Ella;
  readonly onElla: (apply: (prev: Ella) => Ella) => void;
}) {
  const [draft, setDraft] = useState('');
  // `waiting` is the visible "Leyendo."; `busy` is the re-entrancy guard, and it
  // outlasts it. Extraction runs after her reply is on screen and must stay
  // silent — but a second send during it would interleave two writes of the same
  // vault — so the composer stays locked while nothing says why.
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const tail = useRef<HTMLDivElement>(null);

  // The opener is her first turn, written into the transcript once so the
  // conversation has somewhere to start and he never faces an empty box.
  const turns: readonly Turn[] =
    ella.conversacion.length > 0
      ? ella.conversacion
      : [{ rol: 'ella', texto: pickOpener(ella.anteriores.length) }];

  useEffect(() => {
    tail.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns.length, waiting, blocked]);

  async function send() {
    const texto = draft.trim();
    if (texto === '' || busy) return;
    setBusy(true);

    const withHim: Turn[] = [...turns, { rol: 'el', texto }];
    // What the vault holds right now, so a blocked reply can be rolled back to it.
    const stored = ella.conversacion;
    setDraft('');
    setFailure(null);
    setBlocked(null);
    setWaiting(true);
    onElla((prev) => ({ ...prev, conversacion: withHim }));

    const reply = await requestChat(cycle, ella, turns, texto);

    if (reply.status === 'blocked') {
      // The floor fired. Verbatim, in `.plain` like every other surface, never
      // as a turn in her voice — and his line is rolled back out of the stored
      // transcript. It was written optimistically at the top of `send` so he
      // could see it; leaving it there would ship it as `historial` on the next
      // turn, and only `mensaje` is screened, so refused text would reach the
      // character one call later.
      onElla((prev) => ({ ...prev, conversacion: stored }));
      setBlocked(reply.response);
      setWaiting(false);
      setBusy(false);
      return;
    }
    if (reply.status === 'error') {
      setFailure(reply.message);
      setWaiting(false);
      setBusy(false);
      return;
    }

    const withHer: Turn[] = [...withHim, { rol: 'ella', texto: reply.data.texto }];
    onElla((prev) => ({ ...prev, conversacion: withHer }));
    setWaiting(false);

    // Layer 2, quietly. The last thing she asked is the question this answers.
    const pregunta = lastFrom(turns, 'ella');
    const extraction = await requestExtraction(cycle, ella, pregunta, texto);
    setBusy(false);
    if (extraction.status !== 'ok') return;

    const cerrar = extraction.data.cerrarTema;
    onElla((prev) => ({
      ...prev,
      observaciones: [...prev.observaciones, ...extraction.data.observaciones],
      temasCerrados:
        cerrar !== null && !prev.temasCerrados.includes(cerrar)
          ? [...prev.temasCerrados, cerrar]
          : prev.temasCerrados,
    }));
  }

  return (
    <>
      <p className="voice-lead">Quién es ella</p>
      <p className="voice">{CHAT_INTRO_ES}</p>

      <div className="conversacion">
        {turns.map((turn, index) => (
          <p key={index} className={turn.rol === 'ella' ? 'voice turno-ella' : 'turno-el'}>
            {turn.texto}
          </p>
        ))}
        {waiting && <p className="voice turno-ella pending">Leyendo.</p>}
        {blocked !== null && <p className="voice plain">{blocked}</p>}
        <div ref={tail} />
      </div>

      {failure !== null && (
        <p className="field-error" role="alert">
          {failure}
        </p>
      )}

      <form
        className="escribir"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label className="field">
          <span className="field-label">{CHAT_PLACEHOLDER_ES}</span>
          <textarea
            value={draft}
            rows={3}
            maxLength={2000}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends, Shift+Enter breaks the line. He is writing a
              // message, not a document.
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
          />
        </label>
        <div className="controls">
          <button type="submit" disabled={draft.trim() === '' || busy}>
            Contárselo
          </button>
        </div>
      </form>
    </>
  );
}

/** Stable per install rather than random per render, so it stops moving. */
function pickOpener(seed: number): string {
  return CHAT_OPENERS_ES[seed % CHAT_OPENERS_ES.length] ?? CHAT_OPENERS_ES[0];
}

// A plain loop rather than `findLast`: that is ES2023, vite builds to es2022
// (`vite.config.ts`), and esbuild lowers syntax but never polyfills a prototype
// method — on an older iOS this would throw where nothing is watching.
function lastFrom(turns: readonly Turn[], rol: Turn['rol']): string | null {
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const turn = turns[i];
    if (turn?.rol === rol) return turn.texto;
  }
  return null;
}
