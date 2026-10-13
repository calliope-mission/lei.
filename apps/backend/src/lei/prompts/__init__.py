"""Prompt assembly — the four AI functions, in three languages.

The pattern is fixed: voiced system block → volatile user block → JSON-only
output → one job per call. ``build_prompt`` dispatches exhaustively on
``kind``; ``tests/test_prompts.py`` pins the count at four and the invariants:

- ``system`` is byte-identical per ``(kind, lang)``. It is the cache prefix;
  no day, name, date, portrait or observation may appear in it.
- FAILING goldens never enter a prompt.
- Nothing here restates the character — tone language lives in ``lei.voice``.
"""

from dataclasses import dataclass

from pydantic import BaseModel

from lei.content import content
from lei.goldens import goldens
from lei.lint.engine import lint_voice
from lei.schemas import (
    ChatRequest,
    ChatTurn,
    CycleContext,
    Extraction,
    ExtractRequest,
    GenerateRequest,
    PersonalContext,
    Portrait,
    PortraitRequest,
    Tip,
    TipRequest,
)
from lei.voice import lang_module, voice

OPUS = "claude-opus-5"
HAIKU = "claude-haiku-4-5"


@dataclass(frozen=True)
class PromptSpec:
    kind: str
    lang: str
    model: str
    # Opus 5 only; Haiku 4.5 rejects it.
    effort: str | None
    max_tokens: int
    # Stable per (kind, lang). Carries the cache breakpoint when `cache`.
    system: str
    # Volatile. Never cached.
    user: str
    schema: type[BaseModel]
    cache: bool


def prompt_text(lang: str) -> dict[str, str]:
    return lang_module(__name__, lang).PROMPT_TEXT


def few_shot(lang: str, surface: str = "tip") -> str:
    """Built from the PASSING goldens only. FAILING never enters a prompt.

    Filtered to the surface it is pasted into. The goldens are tip-shaped, and
    seven of the thirty run past the chat cap or carry an exclamation; pasted
    into the chat block as "how you sound when you get it right" they taught
    the model to break the rule stated two paragraphs above them. Few-shot
    beats instruction, so the exemplar has to obey the block it lives in.
    """
    lines = "\n".join(
        f"- {g.text}"
        for g in goldens(lang).PASSING
        if not lint_voice(g.text, lang, surface=surface)
    )
    # Those lines are tips, and a tip hands him a move. Chat keeps the tone, not the shape.
    intro = prompt_text(lang)["few_shot_intro_chat" if surface == "chat" else "few_shot_intro"]
    return f"{intro}\n{lines}"


def system_block(lang: str, delta: str, surface: str = "tip") -> str:
    """VOICE + the per-surface delta + few-shot + the output-shape line."""
    v = voice(lang)
    return "\n\n".join([v.VOICE, delta, few_shot(lang, surface), v.JSON_ONLY])


def render_cycle(cycle: CycleContext, lang: str) -> str:
    """Where she is, or the plain admission that the app does not know.

    The stale branch never routes the fix through her: eval run one on `main`
    produced a tip where the app talked about its own stale date and had him
    interrogate her mid-walk. Updating the date is his, on the settings screen.
    """
    t = prompt_text(lang)
    if cycle.stale or cycle.day is None or cycle.phase is None:
        return t["cycle_stale"]
    if cycle.late:
        return t["cycle_late"].format(day=cycle.day)
    phases = content(lang)["phases"]
    return t["cycle_line"].format(
        day=cycle.day,
        phase_name=phases["phases"][cycle.phase]["name"],
        register=" ".join(phases["register"][cycle.band]),
    )


def render_personal(personal: PersonalContext, lang: str) -> str:
    """The portrait as *his report*, never as fact (spec-personalization §4).
    The attribution rule is repeated last — closest to the generation — with
    the shape it has to take inside the sentence itself."""
    t = prompt_text(lang)
    parts = [
        t["personal_name"].format(name=personal.name) if personal.name else t["personal_no_name"]
    ]
    if personal.portrait:
        parts.append(f"{t['personal_portrait_intro']}\n{personal.portrait}")
    if personal.observations:
        lines = [
            f"- [{o.attribution}] {t['personal_' + o.attribution]} {o.text}"
            for o in personal.observations
        ]
        parts.append("\n".join([t["personal_observations_intro"], *lines]))
    else:
        parts.append(t["personal_empty"])
    has_material = bool(personal.portrait or personal.observations)
    if personal.closedTopics:
        # He skipped the very first Know Her question: a closed topic and
        # nothing stored. The ordinary paragraph would promise material the
        # line above just denied, and `attribution_last` is withheld here, so
        # nothing would tell the model how to attribute what it invented to
        # fill the gap. This is the most reachable state in the product.
        key = "personal_closed" if has_material else "personal_closed_empty"
        parts.append(t[key].format(topics=", ".join(personal.closedTopics)))
    if has_material:
        parts.append(t["attribution_last"])
    return "\n\n".join(parts)


def _tip(req: TipRequest) -> PromptSpec:
    t = prompt_text(req.lang)
    parts = [
        t["task_tip"],
        render_cycle(req.cycle, req.lang),
        render_personal(req.personal, req.lang),
    ]
    if req.previous:
        parts.append(
            "\n".join([t["previous_intro"], *[f"- {p}" for p in req.previous], t["previous_outro"]])
        )
    if req.shownGeneric:
        parts.append(t["shown_generic"].format(hero="\n".join(f"- {h}" for h in req.shownGeneric)))
    return PromptSpec(
        kind="tip",
        lang=req.lang,
        model=OPUS,
        effort="medium",
        max_tokens=400,
        system=system_block(req.lang, voice(req.lang).VOICE_TIPS),
        user="\n\n".join(parts),
        schema=Tip,
        cache=True,
    )


def _chat(req: ChatRequest) -> PromptSpec:
    t = prompt_text(req.lang)
    parts = [render_cycle(req.cycle, req.lang), render_personal(req.personal, req.lang)]
    if req.history:
        label = {"him": t["chat_him"], "her": t["chat_you"]}
        parts.append(
            "\n".join(
                [t["chat_history_intro"], *[f"{label[m.role]}: {m.text}" for m in req.history]]
            )
        )
    parts += [t["chat_last"].format(message=req.message), t["task_chat"], t["chat_soften"]]
    return PromptSpec(
        kind="chat",
        lang=req.lang,
        model=OPUS,
        effort="medium",
        max_tokens=500,
        system=system_block(req.lang, voice(req.lang).VOICE_CHAT, "chat"),
        user="\n\n".join(parts),
        schema=ChatTurn,
        cache=True,
    )


def _extract(req: ExtractRequest) -> PromptSpec:
    """The registrar: Haiku, no voice, no cache breakpoint (its prefix never
    reaches Haiku 4.5's 4,096-token cache floor)."""
    t = prompt_text(req.lang)
    stored = (
        "\n".join(f"- {o.text}" for o in req.personal.observations)
        if req.personal.observations
        else t["extract_stored_empty"]
    )
    question = (
        t["extract_question"].format(question=req.question)
        if req.question
        else t["extract_no_question"]
    )
    return PromptSpec(
        kind="extract",
        lang=req.lang,
        model=HAIKU,
        effort=None,
        max_tokens=600,
        system="\n\n".join([t["extract_system"], voice(req.lang).JSON_ONLY]),
        user=t["extract_user"].format(question=question, answer=req.answer, stored=stored),
        schema=Extraction,
        cache=False,
    )


def _portrait(req: PortraitRequest) -> PromptSpec:
    t = prompt_text(req.lang)
    return PromptSpec(
        kind="portrait",
        lang=req.lang,
        model=OPUS,
        effort="medium",
        max_tokens=700,
        system=system_block(req.lang, voice(req.lang).PORTRAIT_RULES),
        user="\n\n".join(
            [
                render_personal(req.personal, req.lang),
                t["portrait_only_material"],
                t["task_portrait"],
            ]
        ),
        schema=Portrait,
        cache=True,
    )


BUILDERS = {"tip": _tip, "chat": _chat, "extract": _extract, "portrait": _portrait}


def build_prompt(req: GenerateRequest) -> PromptSpec:
    """Exhaustive dispatch over the four AI functions. A fifth kind fails here
    loudly; `tests/test_prompts.py` pins the count."""
    builder = BUILDERS.get(req.kind)
    if builder is None:
        raise ValueError(f"unhandled request kind {req.kind!r}")
    return builder(req)  # type: ignore[arg-type]
