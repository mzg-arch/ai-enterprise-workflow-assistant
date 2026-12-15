"""Health check logic, independent of HTTP.

Route handlers stay thin: they translate HTTP to a function call and back.
When dependency checks (database, vector store, AI provider) are added in
later phases, they belong here, not in the route.
"""

from datetime import UTC, datetime

from app import __version__
from app.core.config import Settings
from app.modules.health.schemas import HealthResponse


def get_health_status(settings: Settings) -> HealthResponse:
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=__version__,
        environment=settings.environment,
        timestamp=datetime.now(UTC),
    )
