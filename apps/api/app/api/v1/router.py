# apps/api/app/api/v1/router.py
from fastapi import APIRouter

from app.api.v1.routes import health
from app.api.v1.routes import compliance

api_router = APIRouter()

api_router.include_router(health.router, prefix="", tags=["health"])
api_router.include_router(compliance.router, prefix="/compliance", tags=["compliance"])
