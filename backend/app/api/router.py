"""Composes feature-module routers into the versioned API.

Mounted under /api/v1 in `app.main`. Adding a module = one `include_router`
line here; modules never mount themselves.
"""

from fastapi import APIRouter

from app.modules import health

api_v1_router = APIRouter()
api_v1_router.include_router(health.router)
