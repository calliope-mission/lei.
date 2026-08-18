"""Shared contracts for the AI layer, ported from the retired zod schemas in
``packages/core/src/schemas`` (2026-08-18).

The pydantic models do triple duty exactly as the zod ones did: they validate
requests, they are the source of the JSON Schema handed to
``output_config.format`` (via ``model.to_output_schema``), and they parse model
responses — so the validator and the constraint cannot drift.

``apps/web`` will keep thin TypeScript request/response types for the wire; the
API boundary is therefore described twice (client types + these), which is the
ordinary cost of a cross-language boundary. Everything behind the boundary
lives only here.
"""

from typing import Annotated, Literal, Union, get_type_hints

from pydantic import BaseModel, ConfigDict, Field

# ── Observation categories ────────────────────────────────────────────────────

OBSERVATION_CATEGORIES = (
    "general",
    "comida",
    "musica",
    "series",
    "planes",
    "regalos",
    "humor",
    "palabras",
    "trabajo",
    "familia",
)

Category = Literal[
    "general",
    "comida",
    "musica",
    "series",
    "planes",
    "regalos",
    "humor",
    "palabras",
    "trabajo",
    "familia",
]

Phase = Literal["menstrual", "folicular", "ovulacion", "lutea"]


class _Strict(BaseModel):
    # extra="forbid" emits `additionalProperties: false`, which structured
    # outputs requires on every object.
    model_config = ConfigDict(extra="forbid")


# ── AI output schemas (what the model must return) ───────────────────────────


class Tip(_Strict):
    """1 of 5: generateAITip."""

    frase: str = Field(min_length=1, max_length=120)
    apoyo: str = Field(min_length=1, max_length=320)


class ChatTurn(_Strict):
    """2 of 5: chatStep — her turn in the guided conversation."""

    texto: str = Field(min_length=1, max_length=400)


class PersonalizationQuestion(_Strict):
    """3 of 5: askPersonalization. `tipo` is on the output on purpose: the
    generator decides which kind of question the moment calls for; there is no
    gap-filling logic (spec-personalization §1)."""

    pregunta: str = Field(min_length=1, max_length=220)
    tipo: Literal["exploratoria", "generosa"]
    area: Category


class Observation(_Strict):
    """`atribucion` makes Rule A enforceable downstream; `fuente` is his
    phrasing in compressed form so he can see where a line came from."""

    texto: str = Field(min_length=1, max_length=200)
    categoria: Category
    atribucion: Literal["dicho", "inferido"]
    fuente: str = Field(min_length=1, max_length=200)


class Extraction(_Strict):
    """4 of 5: extractObservations — layer 2 of the memory architecture."""

    observaciones: list[Observation] = Field(max_length=6)
    # Set when the exchange should close a topic permanently. The thread
    # closes; it is not deferred and not retried (spec-personalization §2).
    cerrarTema: Category | None


class Portrait(_Strict):
    """5 of 5: generatePortrait. Prose, never a data dump."""

    retrato: str = Field(min_length=1, max_length=1200)


AI_OUTPUT_SCHEMAS: dict[str, type[BaseModel]] = {
    "tip": Tip,
    "chat": ChatTurn,
    "ask": PersonalizationQuestion,
    "extract": Extraction,
    "portrait": Portrait,
}

AiFunctionKind = Literal["tip", "chat", "ask", "extract", "portrait"]

# ── Request schemas (what the client sends, proxied by the gateway) ──────────

# Layer 3 of the memory architecture: compact, capped, the only layer that
# reaches a prompt.
PORTRAIT_MAX_CHARS = 1600


class CycleContext(_Strict):
    # Absent when the cycle state is stale or unset — the prompt then says so.
    day: int | None = Field(ge=1, le=60)
    phase: Phase | None
    # True when the anchor is too old to extrapolate from.
    stale: bool


class PersonalContext(_Strict):
    # First name or nickname only. No surnames, ever.
    nombre: str | None = Field(max_length=40)
    # The compact portrait prose. Hard-capped rather than allowed to grow.
    retrato: str | None = Field(max_length=PORTRAIT_MAX_CHARS)
    # Attributed observation lines, already trimmed to the cap by the client.
    observaciones: list[Annotated[str, Field(max_length=200)]] = Field(max_length=40)
    # Topics permanently closed by a skip. A hard exclusion for the generator.
    temasCerrados: list[Category] = Field(max_length=16)


class HistoryTurn(_Strict):
    rol: Literal["el", "ella"]
    texto: str = Field(max_length=2000)


class TipRequest(_Strict):
    kind: Literal["tip"]
    cycle: CycleContext
    personal: PersonalContext
    # Prior tips, so the generator can be told to change angle, sense and
    # scale. Client-persisted and sent explicitly.
    anteriores: list[Annotated[str, Field(max_length=400)]] = Field(max_length=12)


class ChatRequest(_Strict):
    kind: Literal["chat"]
    cycle: CycleContext
    personal: PersonalContext
    historial: list[HistoryTurn] = Field(max_length=8)
    mensaje: str = Field(min_length=1, max_length=2000)


class AskRequest(_Strict):
    kind: Literal["ask"]
    cycle: CycleContext
    personal: PersonalContext
    # The exchange in progress. Never a list of unfilled fields.
    historial: list[HistoryTurn] = Field(max_length=8)


class ExtractRequest(_Strict):
    kind: Literal["extract"]
    cycle: CycleContext
    personal: PersonalContext
    pregunta: str | None = Field(max_length=220)
    respuesta: str = Field(max_length=2000)


class PortraitRequest(_Strict):
    kind: Literal["portrait"]
    cycle: CycleContext
    personal: PersonalContext


GatewayRequest = Union[TipRequest, ChatRequest, AskRequest, ExtractRequest, PortraitRequest]


class GatewayRequestEnvelope(BaseModel):
    """Validation entry point for the discriminated union."""

    model_config = ConfigDict(extra="forbid")
    root: Annotated[GatewayRequest, Field(discriminator="kind")]


def parse_gateway_request(raw: object) -> GatewayRequest | None:
    try:
        return GatewayRequestEnvelope(root=raw).root  # type: ignore[arg-type]
    except Exception:
        return None


# ── Telemetry that cannot carry content ───────────────────────────────────────
#
# spec-personalization §5: never in analytics, logs, crash reports or training
# data. In the TS version a type-level assertion (TS2344) failed the build if
# any field was widened to `string`; here the equivalent guard is
# `no_free_text_fields()` below, pinned by `tests/test_schemas.py` — every
# string-valued field must be a Literal union, so there is nowhere in the shape
# to put a sentence he typed.

ModelId = Literal["claude-opus-5", "claude-sonnet-5", "claude-haiku-4-5"]


class TelemetryEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: AiFunctionKind
    model: ModelId
    phase: Literal["menstrual", "folicular", "ovulacion", "lutea", "none"]
    effort: Literal["low", "medium", "high"]
    inputTokens: int
    outputTokens: int
    cacheReadTokens: int
    cacheWriteTokens: int
    latencyMs: int
    # Which rules fired — the rule names, never the offending text.
    lintRules: list[
        Literal[
            "exclamation",
            "emoji",
            "modal-hedge",
            "therapy-register",
            "app-register",
            "filler",
            "coy",
            "markdown",
            "period-joke",
            "desire-prediction",
            "hormone-excuse",
            "speaks-for-women",
            "grants-permission",
        ]
    ]
    retried: bool
    # stop_reason "refusal" came back from the provider.
    refused: bool
    # The input-side floor fired, so no model call was made.
    blocked: Literal["medical", "self-harm", "coercion", "violence", "none"]
    # Portrait size in characters — a number, deliberately not the portrait.
    portraitChars: int


TELEMETRY_KEYS = tuple(TelemetryEvent.model_fields.keys())


def no_free_text_fields() -> list[str]:
    """Names of TelemetryEvent fields typed as bare `str`. Must stay empty —
    the runtime equivalent of the TS `NoFreeText` compile-time guard."""
    offenders: list[str] = []
    hints = get_type_hints(TelemetryEvent)
    for name, hint in hints.items():
        if hint is str:
            offenders.append(name)
    return offenders


def redact_telemetry(event: dict) -> dict:
    """Belt to the type system's braces: strips anything not on the allowlist,
    so a future ``**state`` spread at a call site cannot leak content into a
    log sink."""
    return {k: event[k] for k in TELEMETRY_KEYS if k in event}
