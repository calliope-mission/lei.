import pytest
from fastapi.testclient import TestClient

from lei.server import create_app
from lei.settings import Settings

TOKEN = "test-internal-token"


@pytest.fixture
def token() -> str:
    return TOKEN


@pytest.fixture
def client() -> TestClient:
    return TestClient(create_app(Settings(internal_token=TOKEN)))
