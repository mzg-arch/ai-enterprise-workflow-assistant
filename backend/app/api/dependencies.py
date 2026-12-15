"""Reusable FastAPI dependencies (the equivalent of NestJS providers injected
into controllers). Route handlers declare what they need; FastAPI resolves it
per request."""

from typing import Annotated

from fastapi import Depends, Request

from app.core.config import Settings


def get_app_settings(request: Request) -> Settings:
    """Settings bound to the running app instance (see `create_app`)."""
    return request.app.state.settings


SettingsDep = Annotated[Settings, Depends(get_app_settings)]
