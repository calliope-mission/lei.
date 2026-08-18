"""Prompt assembly — the five AI functions.

Ported from the retired ``packages/core/src/prompts`` (2026-08-18). The pattern
is fixed: warm system prompt → specific user prompt → JSON-only output → one
job per call. Adding a sixth function breaks ``pipeline.py``'s exhaustive
dispatch, and ``tests/test_prompts.py`` pins the invariants:

- The ``system`` string is byte-identical per kind. It is the cache prefix; no
  day number, name, portrait or date may appear in it.
- ``FAILING_ES`` goldens are never composed into a prompt.
- No prompt here restates the character — tone language lives in ``voice.py``.
"""

from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel

from .content import PHASE_COPY_ES
from .goldens import PASSING_ES
from .schemas import (
    AskRequest,
    ChatRequest,
    ChatTurn,
    CycleContext,
    Extraction,
    ExtractRequest,
    GatewayRequest,
    PersonalContext,
    PersonalizationQuestion,
    Portrait,
    PortraitRequest,
    Tip,
    TipRequest,
)
from .voice import VOICE, VOICE_CHAT, VOICE_TIPS


@dataclass(frozen=True)
class PromptSpec:
    kind: str
    model: str
    effort: Literal["low", "medium", "high"]
    max_tokens: int
    # Stable per kind. Carries the cache breakpoint.
    system: str
    # Volatile. Never cached.
    user: str
    schema: type[BaseModel]


def few_shot() -> str:
    """Few-shot block, built from the *passing* goldens only. FAILING_ES is
    never composed into a prompt."""
    lines = "\n".join(f"- {g.text}" for g in PASSING_ES)
    return f"Así suenas cuando aciertas:\n{lines}"


def system_block(delta: str) -> str:
    """VOICE + the per-surface delta + few-shot. Stable, so cacheable."""
    return f"{VOICE}\n\n{delta}\n\n{few_shot()}"


JSON_ONLY = (
    "Responde únicamente con el objeto JSON que te pide el esquema. "
    "Sin texto alrededor, sin explicaciones, sin bloques de código."
)


def render_cycle(cycle: CycleContext) -> str:
    """Where she is, or an explicit admission that we do not know.

    The stale branch never routes the fix through her: eval run one produced a
    tip where the app talked about its own stale date and had him interrogate
    her mid-walk. Updating the date is app-config business, invisible to her.
    """
    if cycle.stale or cycle.day is None or cycle.phase is None:
        return (
            "No sabemos en qué día del ciclo está: la última fecha se ha quedado vieja. "
            "No inventes un día ni una fase. No menciones la fecha vieja, ni la app, ni el "
            "ciclo, y nunca le mandes preguntarle a ella por su regla ni por fechas: eso se "
            "arregla en la pantalla de configuración y a ella no le llega. Escribe algo que "
            "sirva igual sin saber el día."
        )
    copy = PHASE_COPY_ES[cycle.phase]
    return f"Día {cycle.day} del ciclo. Fase {copy['nombre']}. Registro de la semana: {copy['linea']}"


def render_personal(personal: PersonalContext) -> str:
    """Renders the portrait as *his report*, never as fact (Rule A of
    spec-personalization §4). The data the app holds is his account of her —
    the least reliable source available — and the prompt has to say so."""
    parts: list[str] = []

    parts.append(
        f"Ella se llama {personal.nombre}." if personal.nombre else "No sabemos cómo se llama."
    )

    if personal.retrato:
        parts.append(
            "Retrato (esto lo escribiste tú a partir de lo que él te contó; es su versión "
            f"de ella, no un hecho comprobado):\n{personal.retrato}"
        )

    if personal.observaciones:
        parts.append(
            "\n".join(
                [
                    "Lo que él te ha contado de ella. Trátalo como lo que es: su versión.",
                    'Cuando lo uses, atribúyelo — "me has contado que…", "según tú…" — y nunca lo afirmes como si lo supieras.',
                    "Nunca adoptes su adjetivo sobre ella. Si él dice que está fría, lo que sabes es que él ha notado menos calor y le preocupa.",
                    *[f"- {o}" for o in personal.observaciones],
                ]
            )
        )
    else:
        parts.append("Todavía no te ha contado nada de ella. No lo eches en falta ni se lo pidas.")

    if personal.temasCerrados:
        parts.append(
            "Temas cerrados. Él se los saltó y no se vuelve sobre ellos, ni ahora ni más "
            f"adelante: {', '.join(personal.temasCerrados)}."
        )

    # Eval run one: two fixtures asserted stored observations as fact despite
    # the instructions above. The rule is repeated last — closest to the
    # generation — with the shape it has to take inside the sentence itself.
    if personal.retrato or personal.observaciones:
        parts.append(
            "\n".join(
                [
                    "Última regla, y es la que más se rompe: si usas cualquier dato de arriba, la atribución va DENTRO de la frase.",
                    'Mal: "Se queda callada cuando algo va mal."',
                    'Bien: "Me has contado que se queda callada cuando algo va mal."',
                    'Si la frase no lleva el "me has contado" o el "según tú" dentro, reescríbela o no uses el dato.',
                ]
            )
        )

    return "\n\n".join(parts)


def _render_history(historial: list, empty: str) -> str:
    if not historial:
        return empty
    return "\n".join(f"{'ÉL' if m.rol == 'el' else 'TÚ'}: {m.texto}" for m in historial)


def build_tip_prompt(req: TipRequest) -> PromptSpec:
    """1 of 5."""
    if req.anteriores:
        previous = "\n".join(
            [
                "Ya le has dado estas. No repitas su ángulo, su sentido, su categoría ni su escala:",
                *[f"- {p}" for p in req.anteriores],
                "Que esta sea distinta de verdad: otro ángulo, otro sentido, otra escala. Si toca intimidad, cambia también de enfoque de iniciativa.",
            ]
        )
    else:
        previous = "Es la primera que le das."

    return PromptSpec(
        kind="tip",
        model="claude-opus-5",
        effort="medium",
        max_tokens=400,
        system=f"{system_block(VOICE_TIPS)}\n\n{JSON_ONLY}",
        user="\n\n".join(
            [
                "Escribe UNA sugerencia para hoy.",
                render_cycle(req.cycle),
                render_personal(req.personal),
                previous,
                '"frase" es una línea imperativa y concreta, de menos de doce palabras. "apoyo" son una o dos frases que la elaboran y acaban en la instrucción. Si hay un detalle concreto de ella, ánclala ahí.',
            ]
        ),
        schema=Tip,
    )


def build_chat_prompt(req: ChatRequest) -> PromptSpec:
    """2 of 5."""
    history = _render_history(req.historial, "(no hay conversación previa)")

    return PromptSpec(
        kind="chat",
        model="claude-opus-5",
        effort="medium",
        max_tokens=500,
        system=f"{system_block(VOICE_CHAT)}\n\n{JSON_ONLY}",
        user="\n\n".join(
            [
                render_cycle(req.cycle),
                render_personal(req.personal),
                f"Conversación hasta ahora:\n{history}",
                f"Lo último que te ha dicho él: {req.mensaje}",
                "Contesta. Corto. Si su mensaje trae pérdida, dolor serio o angustia, baja al registro suave ahora mismo, en este turno.",
            ]
        ),
        schema=ChatTurn,
    )


def build_ask_prompt(req: AskRequest) -> PromptSpec:
    """3 of 5."""
    history = _render_history(req.historial, "(no hay conversación previa: abre tú)")

    return PromptSpec(
        kind="ask",
        model="claude-opus-5",
        effort="medium",
        max_tokens=300,
        system="\n\n".join(
            [
                system_block(VOICE_CHAT),
                # The rule that replaces a per-session cap: the one thing that
                # separates curiosity from harvesting.
                "Haces UNA pregunta, y sale de lo que él acaba de decir. Nunca preguntas para rellenar un hueco en lo que sabes de ella: no hay huecos que rellenar, no hay ficha que completar, no hay nada pendiente.",
                'Aproximadamente la mitad de tus preguntas son generosas: no recogen nada y existen para que él vuelva a mirarla bien. "¿Cuándo la viste disfrutar de algo de verdad por última vez?" "¿Qué hace ella que dejaste de notar?" El hecho de que él las conteste ya es el producto.',
                'La otra mitad son exploratorias y siguen su hilo: qué nota, qué hace, qué deja de hacer. Nunca le pides una valoración de ella. "¿Qué hace cuando está cansada y no lo dice?" sí. "¿Cómo describirías su carácter?" no.',
                "Prohibido preguntar por: su historia sexual, su salud mental, sus relaciones anteriores, conflictos de familia, dinero, o cualquier cosa que él tuviera que traicionar una confidencia para contestar.",
                JSON_ONLY,
            ]
        ),
        user="\n\n".join(
            [
                render_cycle(req.cycle),
                render_personal(req.personal),
                f"Conversación hasta ahora:\n{history}",
                'Haz la siguiente pregunta. Marca en "tipo" si es generosa o exploratoria, y en "area" la zona a la que pertenece.',
            ]
        ),
        schema=PersonalizationQuestion,
    )


def build_extract_prompt(req: ExtractRequest) -> PromptSpec:
    """4 of 5. The cheap mechanical pass — Haiku, low effort, JSON in JSON out.

    Replaces v4's aiOrganize, which is deleted rather than ported: it turned a
    free-text note into a third-person fact about her — the grievance-amplifier
    failure mode spec-personalization §4 exists to prevent."""
    stored = (
        "\n".join(f"- {o}" for o in req.personal.observaciones)
        if req.personal.observaciones
        else "(nada todavía)"
    )
    return PromptSpec(
        kind="extract",
        model="claude-haiku-4-5",
        effort="low",
        max_tokens=600,
        system="\n\n".join(
            [
                "Conviertes lo que un hombre acaba de contar sobre su pareja en observaciones estructuradas. No recomiendas nada, no interpretas a ella, no escribes con estilo. Es un trabajo de registro.",
                "REGLA QUE MANDA: nunca adoptas su adjetivo sobre ella. Una caracterización negativa se guarda como su experiencia o no se guarda.",
                'Él dice: "ha estado fría últimamente" → guardas: "Ha notado menos calor del habitual y le preocupa." Es un hecho sobre su experiencia, que es verdad, y no un veredicto sobre ella, que no te toca.',
                'Él dice: "le encanta el cine coreano" → guardas: "Le gusta el cine coreano." Eso sí es un hecho que él puede saber.',
                "Prueba para cada línea: si ella la leyera, ¿se sentiría conmovida o humillada? Conmovida se guarda. Cualquier otra cosa se cae. No hay tercera categoría.",
                'En "atribucion" pon "dicho" si él lo afirmó directamente e "inferido" si lo estás deduciendo. En "fuente" pon su frase en versión comprimida, para que él pueda ver de dónde salió cada línea y corregirla.',
                'Si él se salta la pregunta, la esquiva, cambia de tema o contesta de forma muy escueta, devuelve el área en "cerrarTema" y no saques observaciones a la fuerza. Un salto es información: ese hilo se cierra y no se vuelve a abrir.',
                "Si no hay nada que valga la pena guardar, devuelve la lista vacía. Vacío es una respuesta correcta y frecuente.",
                JSON_ONLY,
            ]
        ),
        user="\n\n".join(
            [
                f"Le preguntaste: {req.pregunta}" if req.pregunta else "Nota suelta, sin pregunta previa.",
                f"Él contestó: {req.respuesta}",
                f"Lo que ya tienes guardado (no lo repitas):\n{stored}",
            ]
        ),
        schema=Extraction,
    )


def build_portrait_prompt(req: PortraitRequest) -> PromptSpec:
    """5 of 5. The object is deliberately him, not her: same facts, different
    artifact — and the difference is what it reads as when she finds it, which
    she will."""
    return PromptSpec(
        kind="portrait",
        model="claude-opus-5",
        effort="medium",
        max_tokens=700,
        system="\n\n".join(
            [
                system_block(VOICE_TIPS),
                "Escribes un retrato en prosa. El objeto del retrato es ÉL prestando atención, no ella. Es la diferencia entre un hombre que se fija y un expediente.",
                "Se lee como algo que él podría llegar a enseñarle. Prueba: si ella lo leyera, ¿se sentiría conmovida o humillada? Si hay una sola línea que no supere eso, no la escribas.",
                "Todo va atribuido a él: lo que ha notado, lo que ha aprendido, lo que se le pasó por alto y ya no. Nada afirmado sobre el interior de ella.",
                # Eval run three: a portrait opened with "me has contado" and
                # then wove in scenes nobody gave it. Flattering invention is
                # still invention, and it turns his portrait into fiction.
                "Solo puedes usar el material que él te ha dado: lo que hay en el retrato y en las observaciones. No inventes ninguna observación nueva — ni un gesto, ni una escena, ni un detalle concreto — por bien que quede. Un retrato con material inventado deja de ser suyo.",
                "De tres a seis frases. Cálido, evocador, seco. Sin cursilería, sin listas, sin títulos.",
                JSON_ONLY,
            ]
        ),
        user="\n\n".join(
            [
                render_personal(req.personal),
                "Escribe el retrato. Si lo que tienes no da para uno honesto, escribe menos en vez de rellenar.",
            ]
        ),
        schema=Portrait,
    )


_BUILDERS = {
    "tip": build_tip_prompt,
    "chat": build_chat_prompt,
    "ask": build_ask_prompt,
    "extract": build_extract_prompt,
    "portrait": build_portrait_prompt,
}


def build_prompt(req: GatewayRequest) -> PromptSpec:
    """Exhaustive dispatch over the five AI functions. A sixth request kind
    fails here loudly — `tests/test_prompts.py` pins the count."""
    builder = _BUILDERS.get(req.kind)
    if builder is None:  # pragma: no cover — unreachable via parse_gateway_request
        raise ValueError(f"Unhandled request kind: {req.kind}")
    return builder(req)
