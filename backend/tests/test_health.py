from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app import __version__
from app.modules.health import HealthResponse
from tests.conftest import ALLOWED_ORIGIN

HEALTH_URL = "/api/v1/health"


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get(HEALTH_URL)

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "AI Enterprise Workflow Assistant API"
    assert body["version"] == __version__
    assert body["environment"] == "test"


def test_health_response_matches_contract(client: TestClient) -> None:
    body = client.get(HEALTH_URL).json()

    # Validating against the schema proves the contract, not just a few keys.
    health = HealthResponse.model_validate(body)
    assert set(body) == set(HealthResponse.model_fields)
    assert health.timestamp.tzinfo is not None
    assert abs(datetime.now(UTC) - health.timestamp) < timedelta(seconds=5)


def test_health_allows_configured_cors_origin(client: TestClient) -> None:
    response = client.get(HEALTH_URL, headers={"Origin": ALLOWED_ORIGIN})

    assert response.headers.get("access-control-allow-origin") == ALLOWED_ORIGIN


def test_health_preflight_from_configured_origin(client: TestClient) -> None:
    response = client.options(
        HEALTH_URL,
        headers={"Origin": ALLOWED_ORIGIN, "Access-Control-Request-Method": "GET"},
    )

    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == ALLOWED_ORIGIN


def test_health_rejects_unknown_cors_origin(client: TestClient) -> None:
    response = client.get(HEALTH_URL, headers={"Origin": "http://evil.example.com"})

    # The request itself succeeds server-side, but without the CORS header the
    # browser refuses to expose the response to the calling page.
    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


def test_unknown_route_returns_404(client: TestClient) -> None:
    assert client.get("/api/v1/does-not-exist").status_code == 404
