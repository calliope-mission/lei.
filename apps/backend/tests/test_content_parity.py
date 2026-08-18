"""The phase copy exists in two languages: the full copy in TypeScript (the
web app renders it without AI) and the two prompt-facing fields here. A rule
stated twice is a rule that will diverge — this test is the enforcement:
it parses the TS source and fails if `nombre` or `linea` ever differ."""

import re
from pathlib import Path

from her_backend.content import PHASE_COPY_ES

_TS_FILE = Path(__file__).parents[3] / "packages" / "core" / "src" / "content" / "phases.es.ts"


def test_python_copy_matches_typescript_source() -> None:
    src = _TS_FILE.read_text(encoding="utf-8")
    for phase, copy in PHASE_COPY_ES.items():
        block_match = re.search(phase + r":\s*\{(.*?)\n  \},", src, re.DOTALL)
        assert block_match, f"phase {phase} missing from {_TS_FILE}"
        block = block_match.group(1)
        nombre = re.search(r"nombre:\s*'([^']*)'", block)
        linea = re.search(r"linea:\s*'([^']*)'", block)
        assert nombre and nombre.group(1) == copy["nombre"], phase
        assert linea and linea.group(1) == copy["linea"], phase
