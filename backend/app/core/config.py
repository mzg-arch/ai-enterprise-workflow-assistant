"""Application configuration loaded from environment variables.

Settings are read (in priority order) from real environment variables, then
from a local `.env` file, then from the defaults declared below. Pydantic
validates every value at startup, so a misconfigured deployment fails fast
instead of failing on the first request.
"""

from functools import lru_cache
from typing import Annotated, Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

Environment = Literal["development", "test", "production"]
LogLevel = Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "AI Enterprise Workflow Assistant API"
    environment: Environment = "development"
    log_level: LogLevel = "INFO"

    # Comma-separated in the environment, e.g.
    # CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
    # `NoDecode` stops pydantic-settings from expecting a JSON array so the
    # validator below can split the plain string instead.
    cors_allowed_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000"]
    )

    @field_validator("log_level", mode="before")
    @classmethod
    def _normalize_log_level(cls, value: object) -> object:
        return value.upper() if isinstance(value, str) else value

    @field_validator("cors_allowed_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("cors_allowed_origins")
    @classmethod
    def _reject_wildcard_origin(cls, origins: list[str]) -> list[str]:
        if "*" in origins:
            raise ValueError("Wildcard CORS origin is not allowed; list origins explicitly.")
        # Browsers send the Origin header without a trailing slash.
        return [origin.rstrip("/") for origin in origins]


@lru_cache
def get_settings() -> Settings:
    """Return the process-wide settings instance (created once, then cached)."""
    return Settings()
