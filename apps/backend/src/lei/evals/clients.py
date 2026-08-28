"""Two ``ModelClient`` wrappers the live run composes over ``AnthropicClient``.

``RetryingClient``: a transient upstream failure (429, 5xx, overloaded, a
dropped connection) costs a retry, not the run — one such error forty calls
into a calibration pass is the reason it exists. ``CountingClient``: counts
calls and sums usage, so the floor stage can assert "zero model calls" and
the summary can price the run.
"""

import sys
import time
from collections.abc import Callable
from dataclasses import replace

from lei.model import ModelClient, ModelResult, UpstreamError, Usage
from lei.prompts import PromptSpec


class RetryingClient:
    def __init__(
        self,
        inner: ModelClient,
        *,
        attempts: int = 3,
        sleep: Callable[[float], None] = time.sleep,
    ) -> None:
        self._inner = inner
        self._attempts = attempts
        self._sleep = sleep

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        for attempt in range(self._attempts):
            try:
                return self._inner.complete(spec, repair_note=repair_note)
            except UpstreamError as e:
                # Status only, never a body: the run's table says "upstream" and
                # this line says which upstream.
                sys.stderr.write(f"{e} on attempt {attempt + 1}/{self._attempts}\n")
                if attempt == self._attempts - 1 or not e.retryable:
                    raise
                self._sleep(2.0 * (attempt + 1))
        raise AssertionError("unreachable")


class CountingClient:
    def __init__(self, inner: ModelClient) -> None:
        self._inner = inner
        self.calls = 0
        self.usage = Usage()

    def complete(self, spec: PromptSpec, *, repair_note: str | None = None) -> ModelResult:
        self.calls += 1
        result = self._inner.complete(spec, repair_note=repair_note)
        u, r = self.usage, result.usage
        self.usage = replace(
            u,
            input_tokens=u.input_tokens + r.input_tokens,
            output_tokens=u.output_tokens + r.output_tokens,
            cache_read_input_tokens=u.cache_read_input_tokens + r.cache_read_input_tokens,
            cache_creation_input_tokens=u.cache_creation_input_tokens
            + r.cache_creation_input_tokens,
        )
        return result
