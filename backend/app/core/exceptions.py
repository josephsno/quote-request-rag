"""Errors that any app can raise, each carrying the HTTP status and code it becomes.

This module does not import FastAPI, so domain code (search, readers, the pipeline) can
raise these too. core/handlers.py turns them into the error format.
"""


class AppError(Exception):
    """Base for every error we send on purpose. Subclass it for an error that recurs.

    `message` must be one sentence that is safe to show a user.
    """

    status = 400
    code = "bad_request"
    message = "The request could not be handled."

    def __init__(self, message: str | None = None, *, status: int | None = None, code: str | None = None):
        self.message = message or self.message
        self.status = status or self.status
        self.code = code or self.code
        super().__init__(self.message)


class NotFound(AppError):
    status = 404
    code = "not_found"
    message = "Nothing was found."


class PayloadTooLarge(AppError):
    status = 413
    code = "file_too_large"
    message = "The file is too large."


class Conflict(AppError):
    status = 409
    code = "conflict"
    message = "This clashes with something that already exists."


class Unprocessable(AppError):
    status = 422
    code = "unprocessable"
    message = "The request could not be processed."
