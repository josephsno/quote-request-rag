"""Dependencies for quote routes, so they never reach into app state themselves."""
from typing import Annotated, TypeAlias

from fastapi import Depends, Request

from .pipeline import QuotePipeline


def _pipeline(request: Request) -> QuotePipeline:
    return request.app.state.pipeline  # set once at startup in app/main.py


# Use as a route parameter: `def route(pipeline: Pipeline): ...`
Pipeline: TypeAlias = Annotated[QuotePipeline, Depends(_pipeline)]
