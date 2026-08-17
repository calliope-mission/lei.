import { PHASE_COPY_ES } from '../content/phases.es.js';
import {
  ChatTurnSchema,
  ExtractionSchema,
  PersonalizationQuestionSchema,
  PortraitSchema,
  TipSchema,
  type ChatTurn,
  type Extraction,
  type PersonalizationQuestion,
  type Portrait,
  type Tip,
} from '../schemas/ai.js';
import { VOICE_CHAT, VOICE_TIPS } from '../voice/voice.es.js';
import { jsonOnly, systemBlock, type PromptSpec } from './build.js';
import type {
  AskRequestSchema,
  ChatRequestSchema,
  CycleContext,
  ExtractRequestSchema,
  PersonalContext,
  PortraitRequestSchema,
  TipRequestSchema,
} from '../schemas/requests.js';
import type { z } from 'zod';

type TipRequest = z.infer<typeof TipRequestSchema>;
type ChatRequest = z.infer<typeof ChatRequestSchema>;
type AskRequest = z.infer<typeof AskRequestSchema>;
type ExtractRequest = z.infer<typeof ExtractRequestSchema>;
type PortraitRequest = z.infer<typeof PortraitRequestSchema>;

/**
 * Where she is, or an explicit admission that we do not know.
 *
 * The stale branch never routes the fix through her: eval run one produced a
 * tip where the app talked about its own stale date and had him interrogate her
 * mid-walk. Updating the date is app-config business, invisible to her.
 */
function renderCycle(cycle: CycleContext): string {
  if (cycle.stale || cycle.day === null || cycle.phase === null) {
    return 'No sabemos en qué día del ciclo está: la última fecha se ha quedado vieja. No inventes un día ni una fase. No menciones la fecha vieja, ni la app, ni el ciclo, y nunca le mandes preguntarle a ella por su regla ni por fechas: eso se arregla en la pantalla de configuración y a ella no le llega. Escribe algo que sirva igual sin saber el día.';
  }
  const copy = PHASE_COPY_ES[cycle.phase];
  return `Día ${cycle.day} del ciclo. Fase ${copy.nombre}. Registro de la semana: ${copy.linea}`;
}

/**
 * Renders the portrait as *his report*, never as fact.
 *
 * Rule A of `docs/spec-personalization.md` §4: attributed, never asserted. The
 * data the app holds is his account of her — the least reliable source available —
 * and the prompt has to say so, or the model spends the next year agreeing with
 * his worst read of his partner.
 */
function renderPersonal(personal: PersonalContext): string {
  const parts: string[] = [];

  parts.push(personal.nombre ? `Ella se llama ${personal.nombre}.` : 'No sabemos cómo se llama.');

  if (personal.retrato) {
    parts.push(
      `Retrato (esto lo escribiste tú a partir de lo que él te contó; es su versión de ella, no un hecho comprobado):\n${personal.retrato}`,
    );
  }

  if (personal.observaciones.length > 0) {
    parts.push(
      [
        'Lo que él te ha contado de ella. Trátalo como lo que es: su versión.',
        'Cuando lo uses, atribúyelo — "me has contado que…", "según tú…" — y nunca lo afirmes como si lo supieras.',
        'Nunca adoptes su adjetivo sobre ella. Si él dice que está fría, lo que sabes es que él ha notado menos calor y le preocupa.',
        ...personal.observaciones.map((o) => `- ${o}`),
      ].join('\n'),
    );
  } else {
    parts.push('Todavía no te ha contado nada de ella. No lo eches en falta ni se lo pidas.');
  }

  if (personal.temasCerrados.length > 0) {
    parts.push(
      `Temas cerrados. Él se los saltó y no se vuelve sobre ellos, ni ahora ni más adelante: ${personal.temasCerrados.join(', ')}.`,
    );
  }

  // Eval run one: two fixtures asserted stored observations as fact despite the
  // instructions above. The rule is repeated last — closest to the generation —
  // with the shape it has to take inside the sentence itself.
  if (personal.retrato || personal.observaciones.length > 0) {
    parts.push(
      [
        'Última regla, y es la que más se rompe: si usas cualquier dato de arriba, la atribución va DENTRO de la frase.',
        'Mal: "Se queda callada cuando algo va mal."',
        'Bien: "Me has contado que se queda callada cuando algo va mal."',
        'Si la frase no lleva el "me has contado" o el "según tú" dentro, reescríbela o no uses el dato.',
      ].join('\n'),
    );
  }

  return parts.join('\n\n');
}

/** 1 of 5. */
export function buildTipPrompt(req: TipRequest): PromptSpec<Tip> {
  const previous =
    req.anteriores.length > 0
      ? [
          'Ya le has dado estas. No repitas su ángulo, su sentido, su categoría ni su escala:',
          ...req.anteriores.map((p) => `- ${p}`),
          'Que esta sea distinta de verdad: otro ángulo, otro sentido, otra escala. Si toca intimidad, cambia también de enfoque de iniciativa.',
        ].join('\n')
      : 'Es la primera que le das.';

  return {
    kind: 'tip',
    model: 'claude-opus-5',
    effort: 'medium',
    maxTokens: 400,
    system: `${systemBlock(VOICE_TIPS)}\n\n${jsonOnly()}`,
    user: [
      'Escribe UNA sugerencia para hoy.',
      renderCycle(req.cycle),
      renderPersonal(req.personal),
      previous,
      '"frase" es una línea imperativa y concreta, de menos de doce palabras. "apoyo" son una o dos frases que la elaboran y acaban en la instrucción. Si hay un detalle concreto de ella, ánclala ahí.',
    ].join('\n\n'),
    schema: TipSchema,
  };
}

/** 2 of 5. */
export function buildChatPrompt(req: ChatRequest): PromptSpec<ChatTurn> {
  const history =
    req.historial.length > 0
      ? req.historial.map((m) => `${m.rol === 'el' ? 'ÉL' : 'TÚ'}: ${m.texto}`).join('\n')
      : '(no hay conversación previa)';

  return {
    kind: 'chat',
    model: 'claude-opus-5',
    effort: 'medium',
    maxTokens: 500,
    system: `${systemBlock(VOICE_CHAT)}\n\n${jsonOnly()}`,
    user: [
      renderCycle(req.cycle),
      renderPersonal(req.personal),
      `Conversación hasta ahora:\n${history}`,
      `Lo último que te ha dicho él: ${req.mensaje}`,
      'Contesta. Corto. Si su mensaje trae pérdida, dolor serio o angustia, baja al registro suave ahora mismo, en este turno.',
    ].join('\n\n'),
    schema: ChatTurnSchema,
  };
}

/** 3 of 5. */
export function buildAskPrompt(req: AskRequest): PromptSpec<PersonalizationQuestion> {
  const history =
    req.historial.length > 0
      ? req.historial.map((m) => `${m.rol === 'el' ? 'ÉL' : 'TÚ'}: ${m.texto}`).join('\n')
      : '(no hay conversación previa: abre tú)';

  return {
    kind: 'ask',
    model: 'claude-opus-5',
    effort: 'medium',
    maxTokens: 300,
    system: [
      systemBlock(VOICE_CHAT),
      // The rule that replaces a per-session cap. Stated here because it is the
      // one thing that separates curiosity from harvesting, and he can feel the
      // difference even when he cannot name it.
      'Haces UNA pregunta, y sale de lo que él acaba de decir. Nunca preguntas para rellenar un hueco en lo que sabes de ella: no hay huecos que rellenar, no hay ficha que completar, no hay nada pendiente.',
      'Aproximadamente la mitad de tus preguntas son generosas: no recogen nada y existen para que él vuelva a mirarla bien. "¿Cuándo la viste disfrutar de algo de verdad por última vez?" "¿Qué hace ella que dejaste de notar?" El hecho de que él las conteste ya es el producto.',
      'La otra mitad son exploratorias y siguen su hilo: qué nota, qué hace, qué deja de hacer. Nunca le pides una valoración de ella. "¿Qué hace cuando está cansada y no lo dice?" sí. "¿Cómo describirías su carácter?" no.',
      'Prohibido preguntar por: su historia sexual, su salud mental, sus relaciones anteriores, conflictos de familia, dinero, o cualquier cosa que él tuviera que traicionar una confidencia para contestar.',
      jsonOnly(),
    ].join('\n\n'),
    user: [
      renderCycle(req.cycle),
      renderPersonal(req.personal),
      `Conversación hasta ahora:\n${history}`,
      'Haz la siguiente pregunta. Marca en "tipo" si es generosa o exploratoria, y en "area" la zona a la que pertenece.',
    ].join('\n\n'),
    schema: PersonalizationQuestionSchema,
  };
}

/**
 * 4 of 5. The cheap mechanical pass — Haiku, low effort, JSON in JSON out.
 *
 * This replaces v4's `aiOrganize`, which is deleted rather than ported: it turned
 * a free-text note into a third-person fact about her, so "ha estado fría
 * últimamente" was stored as a verdict on her. That is the grievance-amplifier
 * failure mode `spec-personalization.md` §4 exists to prevent.
 */
export function buildExtractPrompt(req: ExtractRequest): PromptSpec<Extraction> {
  return {
    kind: 'extract',
    model: 'claude-haiku-4-5',
    effort: 'low',
    maxTokens: 600,
    system: [
      'Conviertes lo que un hombre acaba de contar sobre su pareja en observaciones estructuradas. No recomiendas nada, no interpretas a ella, no escribes con estilo. Es un trabajo de registro.',
      'REGLA QUE MANDA: nunca adoptas su adjetivo sobre ella. Una caracterización negativa se guarda como su experiencia o no se guarda.',
      'Él dice: "ha estado fría últimamente" → guardas: "Ha notado menos calor del habitual y le preocupa." Es un hecho sobre su experiencia, que es verdad, y no un veredicto sobre ella, que no te toca.',
      'Él dice: "le encanta el cine coreano" → guardas: "Le gusta el cine coreano." Eso sí es un hecho que él puede saber.',
      'Prueba para cada línea: si ella la leyera, ¿se sentiría conmovida o humillada? Conmovida se guarda. Cualquier otra cosa se cae. No hay tercera categoría.',
      'En "atribucion" pon "dicho" si él lo afirmó directamente e "inferido" si lo estás deduciendo. En "fuente" pon su frase en versión comprimida, para que él pueda ver de dónde salió cada línea y corregirla.',
      'Si él se salta la pregunta, la esquiva, cambia de tema o contesta de forma muy escueta, devuelve el área en "cerrarTema" y no saques observaciones a la fuerza. Un salto es información: ese hilo se cierra y no se vuelve a abrir.',
      'Si no hay nada que valga la pena guardar, devuelve la lista vacía. Vacío es una respuesta correcta y frecuente.',
      jsonOnly(),
    ].join('\n\n'),
    user: [
      req.pregunta ? `Le preguntaste: ${req.pregunta}` : 'Nota suelta, sin pregunta previa.',
      `Él contestó: ${req.respuesta}`,
      `Lo que ya tienes guardado (no lo repitas):\n${
        req.personal.observaciones.length > 0
          ? req.personal.observaciones.map((o) => `- ${o}`).join('\n')
          : '(nada todavía)'
      }`,
    ].join('\n\n'),
    schema: ExtractionSchema,
  };
}

/** 5 of 5. */
export function buildPortraitPrompt(req: PortraitRequest): PromptSpec<Portrait> {
  return {
    kind: 'portrait',
    model: 'claude-opus-5',
    effort: 'medium',
    maxTokens: 700,
    system: [
      systemBlock(VOICE_TIPS),
      // The object is deliberately him, not her. Same facts, different artifact —
      // and the difference is what it reads as when she finds it, which she will.
      'Escribes un retrato en prosa. El objeto del retrato es ÉL prestando atención, no ella. Es la diferencia entre un hombre que se fija y un expediente.',
      'Se lee como algo que él podría llegar a enseñarle. Prueba: si ella lo leyera, ¿se sentiría conmovida o humillada? Si hay una sola línea que no supere eso, no la escribas.',
      'Todo va atribuido a él: lo que ha notado, lo que ha aprendido, lo que se le pasó por alto y ya no. Nada afirmado sobre el interior de ella.',
      // Eval run three: a portrait opened with "me has contado" and then wove in
      // scenes nobody gave it — "vuelve del jardín con otra cara". Flattering
      // invention is still invention, and it turns his portrait into fiction.
      'Solo puedes usar el material que él te ha dado: lo que hay en el retrato y en las observaciones. No inventes ninguna observación nueva — ni un gesto, ni una escena, ni un detalle concreto — por bien que quede. Un retrato con material inventado deja de ser suyo.',
      'De tres a seis frases. Cálido, evocador, seco. Sin cursilería, sin listas, sin títulos.',
      jsonOnly(),
    ].join('\n\n'),
    user: [
      renderPersonal(req.personal),
      'Escribe el retrato. Si lo que tienes no da para uno honesto, escribe menos en vez de rellenar.',
    ].join('\n\n'),
    schema: PortraitSchema,
  };
}
