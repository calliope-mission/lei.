"""One JSON line per request on stdout: enums and numbers, nothing typed.

The allowlist runs again here, at the sink, so a future caller spreading
``**state`` into an event still cannot put a sentence into a log.
"""

import json
import sys

from .schemas import redact_telemetry


def emit_stdout(event: dict) -> None:
    sys.stdout.write(json.dumps(redact_telemetry(event), separators=(",", ":")) + "\n")
    sys.stdout.flush()
