"""One error format for every endpoint.

Every error response has this body, whatever went wrong:

    {"error": {"code": "file_too_large", "message": "The file is larger than 5 MB.", "details": []}}

`code` is stable and meant for programs (the frontend switches on it). `message` is a
sentence that is safe to show to a user. `details` lists problems with single fields.
"""
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

from .exceptions import AppError

log = logging.getLogger(__name__)


class FieldProblem(BaseModel):
    field: str  # dotted path, such as "body.text"
    message: str


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: list[FieldProblem] = []


class ErrorBody(BaseModel):
    error: ErrorDetail


def responses(*statuses: int) -> dict:
    """For a route's `responses=`, so /docs shows the error shape for these statuses."""
    return {status: {"model": ErrorBody} for status in statuses}


# The status codes FastAPI and Starlette raise themselves, mapped to our codes.
_HTTP_CODES = {404: "not_found", 405: "method_not_allowed", 413: "file_too_large"}


def _send(status: int, code: str, message: str, details: list[FieldProblem] | None = None):
    body = ErrorBody(error=ErrorDetail(code=code, message=message, details=details or []))
    return JSONResponse(status_code=status, content=body.model_dump())


def install(app: FastAPI) -> None:
    """Register the handlers that turn exceptions into the error format."""

    @app.exception_handler(AppError)
    async def app_error(_: Request, exc: AppError):
        return _send(exc.status, exc.code, exc.message)

    @app.exception_handler(RequestValidationError)
    async def invalid_request(_: Request, exc: RequestValidationError):
        details = [
            FieldProblem(field=".".join(str(part) for part in e["loc"]), message=e["msg"])
            for e in exc.errors()
        ]
        return _send(422, "invalid_request", "Some fields are missing or not valid.", details)

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException):
        return _send(exc.status_code, _HTTP_CODES.get(exc.status_code, "http_error"), str(exc.detail))

    @app.exception_handler(Exception)
    async def unexpected(_: Request, exc: Exception):
        # A bug. Log the details for us; tell the user nothing about the internals.
        log.exception("Unhandled error", exc_info=exc)
        return _send(500, "internal_error", "Something went wrong on our side. Please try again.")
