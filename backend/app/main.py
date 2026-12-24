"""Builds the FastAPI app and mounts every app's routes. Run from backend/: uvicorn app.main:app --reload

Like a Django project's urls.py: each app (catalog, quotes) owns its routes, and this
file decides where they live. GET /api/v1/health is here because it reports on the whole service.
"""
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import APIRouter, FastAPI, Request
from pydantic import BaseModel

from .catalog import routes as catalog_routes
from .core import handlers
from .core.config import settings
from .quotes import routes as quote_routes
from .quotes.pipeline import QuotePipeline

API_PREFIX = "/api/v1"  # bump to /api/v2 only for a change that breaks existing clients


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Open the database and build search once, not on every request.
    pipeline = QuotePipeline(settings)
    app.state.pipeline = pipeline
    app.state.catalog = pipeline.catalog
    yield
    pipeline.catalog.database.engine.dispose()


class Health(BaseModel):
    status: Literal["ok"]
    mode: Literal["openai", "offline"]
    products: int
    search_up_to_date: bool  # false if search could not be rebuilt after the last product change


health = APIRouter(tags=["health"])


@health.get("/health", response_model=Health)
def get_health(request: Request) -> Health:
    pipeline, catalog = request.app.state.pipeline, request.app.state.catalog
    return Health(
        status="ok",
        mode=pipeline.mode,
        products=len(catalog.search.products),
        search_up_to_date=catalog.search_up_to_date,
    )


app = FastAPI(title="Quote request matcher", lifespan=lifespan)
handlers.install(app)
for router in (health, catalog_routes.router, quote_routes.router):
    app.include_router(router, prefix=API_PREFIX)
