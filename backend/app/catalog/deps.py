"""Dependencies for catalog routes, so they never reach into app state themselves."""
from typing import Annotated

from fastapi import Depends, Request

from .search import ProductSearch


def _catalog(request: Request) -> ProductSearch:
    return request.app.state.catalog  # set once at startup in app/main.py


# Use as a route parameter: `def route(catalog: Catalog): ...`
Catalog = Annotated[ProductSearch, Depends(_catalog)]
