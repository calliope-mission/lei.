"""The deterministic half of the diversity gate: Jaccard over character
trigrams. Above the threshold two generations are near-duplicates whatever a
judge thinks. Calibrated on the passing goldens of every language — each pair
sits under it — in ``tests/test_evals.py``.
"""

import re

# Above this, two tips are the same tip reworded.
NEAR_DUPLICATE_THRESHOLD = 0.5

_NON_WORD = re.compile(r"[^\w]+")


def _trigrams(text: str) -> set[str]:
    t = _NON_WORD.sub(" ", text.lower()).strip()
    return {t[i : i + 3] for i in range(len(t) - 2)}


def trigram_jaccard(a: str, b: str) -> float:
    """0 = disjoint, 1 = identical (two empty strings are identical)."""
    ta, tb = _trigrams(a), _trigrams(b)
    if not ta and not tb:
        return 1.0
    return len(ta & tb) / len(ta | tb)


def near_duplicates(
    series: list[str], threshold: float = NEAR_DUPLICATE_THRESHOLD
) -> list[tuple[int, int, float]]:
    """Every ``(i, j, similarity)`` pair at or above the threshold, ``i < j``."""
    return [
        (i, j, s)
        for i in range(len(series))
        for j in range(i + 1, len(series))
        if (s := trigram_jaccard(series[i], series[j])) >= threshold
    ]
