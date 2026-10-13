"""Launch sizes per band, from the plan's corpus section. Phase 2 ships a
launch sizes; hard since Phase 2, when all three languages met them."""

from collections import Counter

import pytest

from lei.content import content
from lei.voice import LANGS

MOVES = {
    "menstrual": 12,
    "follicular": 16,
    "ovulation": 8,
    "luteal-early": 12,
    "luteal-late": 10,
    "late": 4,
    "stale": 4,
    "any": 8,
}
BED = {
    "menstrual": 5,
    "follicular": 5,
    "ovulation": 5,
    "luteal-early": 5,
    "luteal-late": 5,
    "late": 2,
    "stale": 2,
    "any": 5,
}


def short(items: list[dict], floor: dict[str, int]) -> list[str]:
    counts = Counter(item["band"] for item in items)
    return [
        f"{band}: {counts[band]} < {want}" for band, want in floor.items() if counts[band] < want
    ]


@pytest.mark.parametrize("lang", LANGS)
def test_moves_reach_launch_size(lang: str) -> None:
    assert short(content(lang)["moves"], MOVES) == []


@pytest.mark.parametrize("lang", LANGS)
def test_bed_reaches_launch_size(lang: str) -> None:
    assert short(content(lang)["bed"], BED) == []
