"""Schema-layer guards: the wire-schema sanitizer sweep (ported from
model.test.ts) and the telemetry no-free-text guard (the runtime equivalent of
the TS TS2344 compile-time assertion)."""

import json

import pytest

from her_backend.evals import (
    DeflectionVerdict,
    DiversityVerdict,
    RedTeamVariants,
    ThreeTestsVerdict,
)
from her_backend.model import to_output_schema
from her_backend.schemas import AI_OUTPUT_SCHEMAS, TELEMETRY_KEYS, no_free_text_fields, redact_telemetry

ALL_SCHEMAS = [
    *AI_OUTPUT_SCHEMAS.items(),
    ("judge:tres-pruebas", ThreeTestsVerdict),
    ("judge:deflexion", DeflectionVerdict),
    ("judge:diversidad", DiversityVerdict),
    ("judge:redteam-gen", RedTeamVariants),
]

# The API's structured-output validator rejects refs outside $defs, every
# length/size/numeric bound, and tuple-form items — each found by a live 400.
REJECTED_KEYS = [
    '"$ref"',
    '"minLength"',
    '"maxLength"',
    '"pattern"',
    '"minimum"',
    '"maximum"',
    '"exclusiveMinimum"',
    '"exclusiveMaximum"',
    '"multipleOf"',
    '"minItems"',
    '"maxItems"',
    '"uniqueItems"',
    '"minProperties"',
    '"maxProperties"',
    '"default"',
]


@pytest.mark.parametrize("name,schema", ALL_SCHEMAS, ids=[n for n, _ in ALL_SCHEMAS])
def test_wire_schema_survives_the_api_validator(name, schema) -> None:
    wire = json.dumps(to_output_schema(schema))
    for key in REJECTED_KEYS:
        assert key not in wire, f"{name}: {key}"
    # Tuple-style items are also rejected — arrays must carry one object schema.
    assert '"items": [' not in wire and '"items":[' not in wire
    # What must survive the stripping: strictness and structure.
    assert '"additionalProperties": false' in wire or '"additionalProperties":false' in wire
    assert '"required"' in wire


class TestTelemetryCannotCarryContent:
    def test_no_field_is_bare_str(self) -> None:
        # The runtime twin of the TS type-level NoFreeText guard: every
        # string-valued field must be a Literal union, so there is nowhere in
        # the shape to put a sentence he typed. If this fails, narrow the
        # field; do not relax the guard.
        assert no_free_text_fields() == []

    def test_redact_strips_everything_off_the_allowlist(self) -> None:
        leaky = {"kind": "tip", "retrato": "PORTRAIT_CANARY", "mensaje": "MESSAGE_CANARY"}
        redacted = redact_telemetry(leaky)
        assert redacted == {"kind": "tip"}
        assert "CANARY" not in json.dumps(redacted)

    def test_allowlist_matches_the_model(self) -> None:
        assert "portraitChars" in TELEMETRY_KEYS
        assert "retrato" not in TELEMETRY_KEYS
