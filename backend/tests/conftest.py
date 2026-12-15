from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

ALLOWED_ORIGIN = "http://localhost:3000"


@pytest.fixture
def settings() -> Settings:
    # `_env_file=None` keeps a developer's local .env from leaking into tests.
    return Settings(
        _env_file=None,
        environment="test",
        log_level="WARNING",
        cors_allowed_origins=[ALLOWED_ORIGIN],
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    # The context manager runs the app's lifespan (startup/shutdown).
    with TestClient(create_app(settings)) as test_client:
        yield test_client
