"""``to_output_schema`` sweep: what reaches ``output_config.format``.

Structured outputs reject ``$ref`` outside ``$defs``, every min/max bound and
``pattern``/``format``; ``title`` and ``default`` are pydantic decoration. The
sweep runs over every real output model plus a probe that emits every one of
those keywords, so a pydantic upgrade that adds a new spelling fails here and
not as a live 400.
"""

from typing import Literal

import pytest
from pydantic import BaseModel, ConfigDict, Field

from lei.model import to_output_schema

BANNED = {
    "$ref",
    "$defs",
    "definitions",
    "minLength",
    "maxLength",
    "minItems",
    "maxItems",
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "multipleOf",
    "uniqueItems",
    "minProperties",
    "maxProperties",
    "pattern",
    "format",
    "default",
    "title",
}


class _Inner(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: str = Field(min_length=1, max_length=200)
    category: Literal["food", "music"]


class _Probe(BaseModel):
    """Emits every keyword the sanitiser must strip, and reuses a nested model twice
    so pydantic dedupes it into ``$defs``."""

    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(None, max_length=40, pattern=r"^\S")
    first: _Inner
    items: list[_Inner] = Field(max_length=6)
    count: int = Field(ge=0, le=10)
    tags: list[str] = Field(default_factory=list, max_length=2)
    kind: Literal["a", "b"] | None = None
    when: str = Field(json_schema_extra={"format": "date-time"})


def _models() -> list[type[BaseModel]]:
    try:
        from lei.schemas import OUTPUT_MODELS
    except ImportError:
        return [_Probe]
    return [*OUTPUT_MODELS.values(), _Probe]


MODELS = _models()


def _walk(node: object, path: str = "$"):
    """Yield (path, key, value) for every dict entry, recursively, including inside lists."""
    if isinstance(node, dict):
        for key, value in node.items():
            yield path, key, value
            yield from _walk(value, f"{path}.{key}")
    elif isinstance(node, list):
        for i, item in enumerate(node):
            yield from _walk(item, f"{path}[{i}]")


def _schema_nodes(node: object):
    """Every dict that is a schema node (not a properties/$defs name map)."""
    if isinstance(node, dict):
        yield node
        for key, value in node.items():
            if key in ("properties", "$defs", "definitions") and isinstance(value, dict):
                for sub in value.values():
                    yield from _schema_nodes(sub)
            else:
                yield from _schema_nodes(value)
    elif isinstance(node, list):
        for item in node:
            yield from _schema_nodes(item)


@pytest.mark.parametrize("model", MODELS, ids=[m.__name__ for m in MODELS])
def test_no_banned_keyword_survives(model: type[BaseModel]) -> None:
    # _schema_nodes skips the properties/$defs name maps, so a property *named*
    # "format" or "title" would not count; only the keyword position does.
    offenders = [
        (node, key)
        for node in _schema_nodes(to_output_schema(model))
        for key in BANNED & node.keys()
    ]
    assert not offenders, offenders


@pytest.mark.parametrize("model", MODELS, ids=[m.__name__ for m in MODELS])
def test_every_object_forbids_additional_properties(model: type[BaseModel]) -> None:
    schema = to_output_schema(model)
    for node in _schema_nodes(schema):
        if node.get("type") == "object" or "properties" in node:
            assert node.get("additionalProperties") is False, node


@pytest.mark.parametrize("model", MODELS, ids=[m.__name__ for m in MODELS])
def test_required_lists_survive(model: type[BaseModel]) -> None:
    raw = model.model_json_schema()
    out = to_output_schema(model)
    assert out.get("required", []) == raw.get("required", [])
    assert set(out["properties"]) == set(raw["properties"])
    assert out["type"] == "object"


def test_probe_actually_exercises_the_sanitiser() -> None:
    """Guard the guard: the raw probe schema must contain what the sweep bans."""
    raw = _Probe.model_json_schema()
    keys = {key for _, key, _ in _walk(raw)}
    for banned in ("$ref", "$defs", "maxLength", "maxItems", "minimum", "pattern", "default"):
        assert banned in keys, banned


def test_refs_are_inlined_not_dropped() -> None:
    out = to_output_schema(_Probe)
    first = out["properties"]["first"]
    items = out["properties"]["items"]["items"]
    for node in (first, items):
        assert node["type"] == "object"
        assert set(node["properties"]) == {"text", "category"}
        assert node["properties"]["category"]["enum"] == ["food", "music"]
        assert node["required"] == ["text", "category"]
