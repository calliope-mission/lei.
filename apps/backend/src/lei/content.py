"""The per-language content files, for prompts and for the lint tests.

The web app imports the same JSON directly; nothing is mirrored here. The
directory is found by walking up from this file, which holds in the repo
(``packages/content``) and in the image (``/app/packages/content``).
"""

import json
from collections.abc import Iterator
from functools import cache
from pathlib import Path
from typing import Any

from lei.voice import LANGS

FILES: tuple[str, ...] = ("ui", "phases", "moves", "bed", "chat", "consent")

# Corpus bookkeeping he never reads: not user-facing, so not linted.
_META_KEYS = frozenset({"id", "band", "tags", "kind", "version"})


def content_dir() -> Path:
    for parent in Path(__file__).resolve().parents:
        candidate = parent / "packages" / "content"
        if candidate.is_dir():
            return candidate
    raise FileNotFoundError(f"no packages/content directory above {__file__}")


@cache
def content(lang: str) -> dict[str, Any]:
    """``{file: parsed JSON}`` for one language."""
    if lang not in LANGS:
        raise ValueError(f"unknown language {lang!r}; one of {LANGS}")
    folder = content_dir() / lang
    return {
        name: json.loads((folder / f"{name}.json").read_text(encoding="utf-8")) for name in FILES
    }


def all_strings(lang: str) -> list[tuple[str, str]]:
    """Every user-facing string leaf as ``(dotted.path, text)``, e.g. ``ui.today.header``."""
    return [pair for name in FILES for pair in _leaves(content(lang)[name], name)]


def _leaves(node: Any, path: str) -> Iterator[tuple[str, str]]:
    if isinstance(node, str):
        yield path, node
    elif isinstance(node, dict):
        for key, value in node.items():
            if key not in _META_KEYS:
                yield from _leaves(value, f"{path}.{key}")
    elif isinstance(node, list):
        for i, value in enumerate(node):
            yield from _leaves(value, f"{path}.{i}")
