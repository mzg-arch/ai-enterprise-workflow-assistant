"""HTTP layer for the health module."""

from fastapi import APIRouter

from app.api.dependencies import SettingsDep
from app.modules.health.schemas import HealthResponse
from app.modules.health.service import get_health_status

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Service health check")
def read_health(settings: SettingsDep) -> HealthResponse:
    return get_health_status(settings)
