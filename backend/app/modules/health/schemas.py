"""Typed response contract for the health endpoint."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.core.config import Environment


class HealthResponse(BaseModel):
    status: Literal["ok"] = Field(description="Overall service status.")
    service: str = Field(description="Human-readable service name.")
    version: str = Field(description="Backend application version.")
    environment: Environment = Field(description="Deployment environment name.")
    timestamp: datetime = Field(description="Server time (UTC) when the check ran.")
