"""Dependencies for catalog routes, so they never reach into app state themselves."""
from typing import Annotated, TypeAlias

from fastapi import Depends, Request

from .services import CatalogService


def _catalog(request: Request) -> CatalogService:
    return request.app.state.catalog  # set once at startup in app/main.py


# Use as a route parameter: `def route(catalog: Catalog): ...`
Catalog: TypeAlias = Annotated[CatalogService, Depends(_catalog)]
