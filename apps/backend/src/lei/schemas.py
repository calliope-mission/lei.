"""The wire, mirrored from ``packages/core/src/wire.ts`` field for field.

The pydantic models do triple duty: they validate requests, they are the
source of the JSON Schema handed to ``output_config.format`` (via
``model.to_output_schema``, which strips every bound), and they parse model
responses — so the bounds are re-validated here because the wire schema loses
them.

Every model forbids extra fields: ``extra="forbid"`` is what emits
``additionalProperties: false``, which structured outputs requires on every
object, and it is what makes a renamed field a loud failure instead of a
silently dropped one.
"""

from typing import Annotated, Any, Literal, Union, get_args, get_origin

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

Lang = Literal["es", "en", "it"]
Phase = Literal["menstrual", "follicular", "ovulation", "luteal"]
Band = Literal[
    "menstrual",
    "follicular",
    "ovulation",
    "luteal-early",
    "luteal-late",
    "late",
    "stale",
    "any",
]
# A display grouping and an extraction target only — never a completeness gauge.
Category = Literal["general", "food", "music", "series", "events", "surprises", "memes", "phrases"]
Attribution = Literal["said", "inferred"]
Kind = Literal["tip", "chat", "extract", "portrait"]
BlockCategory = Literal["medical", "self-harm", "coercion", "violence"]

# spec-personalization §7, the caps column "to the prompt".
NAME_MAX = 40
PORTRAIT_CONTEXT_MAX = 1600
PORTRAIT_WRITTEN_MAX = 1200
OBSERVATIONS_MAX = 40
CLOSED_TOPICS_MAX = 8
HISTORY_MAX = 8
EXTRACTED_MAX = 6


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ── Context ───────────────────────────────────────────────────────────────────


class Observation(_Strict):
    id: str = Field(min_length=1)
    text: str = Field(min_length=1, max_length=200)
    category: Category
    attribution: Attribution
    # His phrasing, compressed, so he can see where a line came from.
    source: str = Field(max_length=200)
    at: str


class PersonalContext(_Strict):
    # First name or nickname only. No surnames, ever.
    name: str | None = Field(max_length=NAME_MAX)
    portrait: str | None = Field(max_length=PORTRAIT_CONTEXT_MAX)
    observations: list[Observation] = Field(max_length=OBSERVATIONS_MAX)
    # Closed by a skip; a hard exclusion for every later prompt.
    closedTopics: list[Category] = Field(max_length=CLOSED_TOPICS_MAX)


class CycleContext(_Strict):
    # The anchor date never leaves the device: only what it computes does.
    day: int | None = Field(ge=1, le=60)
    phase: Phase | None
    band: Band
    late: bool
    stale: bool


class Turn(_Strict):
    role: Literal["him", "her"]
    text: str = Field(max_length=2000)


# ── Requests ──────────────────────────────────────────────────────────────────


class TipRequest(_Strict):
    kind: Literal["tip"]
    lang: Lang
    cycle: CycleContext
    personal: PersonalContext
    # Prior tips, so the model can be told to change angle, sense and scale.
    previous: list[Annotated[str, Field(max_length=400)]] = Field(max_length=12)
    # Today's generic hero: "he already saw this, don't paraphrase it".
    shownGeneric: list[Annotated[str, Field(max_length=400)]] = Field(max_length=2)


class ChatRequest(_Strict):
    kind: Literal["chat"]
    lang: Lang
    cycle: CycleContext
    personal: PersonalContext
    history: list[Turn] = Field(max_length=HISTORY_MAX)
    message: str = Field(min_length=1, max_length=2000)


class ExtractRequest(_Strict):
    kind: Literal["extract"]
    lang: Lang
    personal: PersonalContext
    question: str | None = Field(max_length=400)
    answer: str = Field(max_length=2000)


class PortraitRequest(_Strict):
    kind: Literal["portrait"]
    lang: Lang
    personal: PersonalContext


GenerateRequest = Annotated[
    Union[TipRequest, ChatRequest, ExtractRequest, PortraitRequest],  # noqa: UP007
    Field(discriminator="kind"),
]

_REQUEST = TypeAdapter(GenerateRequest)


def parse_request(raw: bytes) -> GenerateRequest | None:
    """The request, or None. Never raises: a bad body is a 400, not a trace."""
    try:
        return _REQUEST.validate_json(raw)
    except Exception:
        return None


# ── Outputs (what the model must return) ─────────────────────────────────────


class Tip(_Strict):
    title: str = Field(min_length=1, max_length=60)
    body: str = Field(min_length=1, max_length=320)
    tags: list[str] = Field(max_length=2)


class ChatTurn(_Strict):
    text: str = Field(min_length=1, max_length=400)
    deflect: bool
    # Set when his turn closed a thread. Closed, not deferred.
    closeTopic: Category | None


class ExtractedObservation(_Strict):
    text: str = Field(min_length=1, max_length=200)
    category: Category
    attribution: Attribution
    source: str = Field(max_length=200)


class Extraction(_Strict):
    observations: list[ExtractedObservation] = Field(max_length=EXTRACTED_MAX)
    closeTopic: Category | None


class Portrait(_Strict):
    text: str = Field(min_length=1, max_length=PORTRAIT_WRITTEN_MAX)


OUTPUT_MODELS: dict[str, type[BaseModel]] = {
    "tip": Tip,
    "chat": ChatTurn,
    "extract": Extraction,
    "portrait": Portrait,
}


# ── Responses ─────────────────────────────────────────────────────────────────


class OkResponse(_Strict):
    # Art. 50(2) of the AI Act asks that generated text be machine-readable as
    # generated, not only visible as such. The chip and `data-ai-generated` are
    # the visible half; this is the half a machine can read, and it travels with
    # the content rather than being inferred from the endpoint. Always true here:
    # every `ok` carries model output. Fixed copy answers as `blocked`, unmarked,
    # because the floor's strings are ours and not the model's.
    status: Literal["ok"]
    kind: Kind
    generated: Literal[True] = True
    output: dict[str, Any]
    # Preview tracing only: the root span id, so a thumb can find its trace.
    trace: str | None = None


class BlockedResponse(_Strict):
    """The safety floor: fixed plain text, no voice, still HTTP 200."""

    status: Literal["blocked"]
    category: BlockCategory
    text: str
    trace: str | None = None


AiResponse = OkResponse | BlockedResponse


# ── Telemetry that cannot carry content ───────────────────────────────────────
#
# Every string-valued field is a Literal union, so there is nowhere in the
# shape to put a sentence he typed. ``no_free_text_fields`` pins it;
# ``redact_telemetry`` is the runtime belt to that brace.

ModelId = Literal["claude-opus-5", "claude-haiku-4-5"]
Effort = Literal["low", "medium", "high"]
Outcome = Literal["ok", "blocked", "refused", "upstream", "invalid"]
StopReason = Literal[
    "end_turn",
    "max_tokens",
    "stop_sequence",
    "tool_use",
    "pause_turn",
    "refusal",
    "model_context_window_exceeded",
]


class TelemetryEvent(_Strict):
    kind: Kind
    lang: Lang
    model: ModelId
    phase: Phase | None
    band: Band
    effort: Effort | None
    outcome: Outcome
    stopReason: StopReason | None
    inputTokens: int
    outputTokens: int
    cacheReadTokens: int
    cacheWriteTokens: int
    latencyMs: int
    # How many lint rules fired — a count, never the rule text or the excerpt.
    lintRules: int
    retried: bool
    # Portrait size in characters — a number, deliberately not the portrait.
    portraitChars: int


TELEMETRY_KEYS: tuple[str, ...] = tuple(TelemetryEvent.model_fields)


def no_free_text_fields(model: type[BaseModel]) -> None:
    """Raises TypeError if any field of ``model`` can hold a bare ``str`` —
    directly, inside an Optional, a Union, or a list. Literal values are not
    types and pass."""
    for name, field in model.model_fields.items():
        if _holds_str(field.annotation):
            raise TypeError(f"{model.__name__}.{name} can carry free text")


def _holds_str(annotation: Any) -> bool:
    if annotation is str:
        return True
    if get_origin(annotation) is Literal:
        return False
    return any(_holds_str(arg) for arg in get_args(annotation))


def redact_telemetry(event: dict[str, Any]) -> dict[str, Any]:
    """Allowlist: anything not a TelemetryEvent field is dropped, so a future
    ``**state`` spread at a call site cannot leak content into a log sink."""
    return {k: event[k] for k in TELEMETRY_KEYS if k in event}
