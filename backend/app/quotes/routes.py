"""POST /api/v1/quotes/text and /api/v1/quotes/file: turn a quote request into ranked products.

Routes are plain functions, not async, so FastAPI runs each in a thread and a slow
OpenAI call does not block other requests.
"""
from fastapi import APIRouter, UploadFile
from pydantic import BaseModel, Field

from ..core.config import settings
from ..core.exceptions import PayloadTooLarge, Unprocessable
from ..core.handlers import responses
from .deps import Pipeline
from .readers import read_upload
from .schemas import QuoteResponse

router = APIRouter(prefix="/quotes", tags=["quotes"])


class TextRequest(BaseModel):
    text: str = Field(min_length=1, max_length=settings.max_text_chars)


@router.post("/text", response_model=QuoteResponse, responses=responses(422, 502))
def quote_from_text(body: TextRequest, pipeline: Pipeline) -> QuoteResponse:
    return pipeline.run(body.text)


@router.post("/file", response_model=QuoteResponse, responses=responses(413, 422, 502))
def quote_from_file(file: UploadFile, pipeline: Pipeline) -> QuoteResponse:
    # Read one byte past the limit to tell "exactly 5 MB" from "too large".
    data = file.file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise PayloadTooLarge("The file is larger than 5 MB.")
    text = read_upload(file.filename or "", data)
    if len(text) > settings.max_text_chars:
        raise Unprocessable("The request is too long.", code="request_too_long")
    return pipeline.run(text)
