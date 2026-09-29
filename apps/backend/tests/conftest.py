import pytest
from fastapi.testclient import TestClient

from lei.server import create_app
from lei.settings import Settings

TOKEN = "test-internal-token"

# The hedges `attribution_last` prescribes for an [inferred] line, verbatim.
# Three places have to agree on them: the prompt that orders them, the lint that
# must not fire on them, and the judge that must not fail them. One table, so a
# reworded hedge fails everywhere at once instead of drifting in two of three.
HEDGES: dict[str, tuple[str, ...]] = {
    "es": ("por lo que cuentas", "me da que", "si no me equivoco"),
    "en": ("from what you have said", "my guess is", "unless I have it wrong"),
    "it": ("da come lo racconti", "mi sa che", "se non sbaglio"),
}
HEDGE_CASES = [(lang, h) for lang, hs in HEDGES.items() for h in hs]


@pytest.fixture
def token() -> str:
    return TOKEN


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(Settings(internal_token=TOKEN)))
