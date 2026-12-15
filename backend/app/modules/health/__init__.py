"""Health module: service liveness reporting.

Public interface (what other code may import):
- `router`: FastAPI router, mounted by `app.api.router`.
- `HealthResponse`: response contract.
"""

from app.modules.health.router import router
from app.modules.health.schemas import HealthResponse

__all__ = ["HealthResponse", "router"]
