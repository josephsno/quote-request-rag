"""POST /api/v1/quotes/text and /api/v1/quotes/file: turn a quote request into ranked products.
POST /api/v1/quotes/summary: stream a short summary of those results, as server-sent events.

Routes are plain functions, not async, so FastAPI runs each in a thread and a slow
OpenAI call does not block other requests.
"""
import json
from collections.abc import Iterator

from fastapi import APIRouter, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from ..core.config import settings
from ..core.exceptions import AppError, PayloadTooLarge, Unprocessable
from ..core.handlers import responses
from .deps import Pipeline
from .pipeline import QuotePipeline
from .readers import read_upload
from .schemas import QuoteResponse, SummaryRequest, Usage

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
    request = read_upload(file.filename or "", data)
    if len(request.text) > settings.max_text_chars:
        raise Unprocessable("The request is too long.", code="request_too_long")
    return pipeline.run(request.text, request.unread_attachments)


@router.post(
    "/summary",
    response_class=StreamingResponse,
    responses={
        200: {"content": {"text/event-stream": {}}, "description": "Events: delta, then done or error"},
        **responses(422, 502),
    },
)
def summarize_quote(body: SummaryRequest, pipeline: Pipeline) -> StreamingResponse:
    """Stream a summary of quote results as server-sent events.

    `delta` events carry the next piece of text: `{"text": "..."}`. The stream ends with
    `done` (`{"usage": {...}}`), or with `error` (`{"error": {code, message, details}}`)
    if the summary fails part way. A failure before the first event is an ordinary
    error response instead.
    """
    usage = Usage()
    pieces = pipeline.summarize(body, usage)
    return StreamingResponse(
        _events(pieces, usage, pipeline),
        media_type="text/event-stream",
        # Send each event at once: no caching, and no buffering by a proxy in front.
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


def _events(pieces: Iterator[str], usage: Usage, pipeline: QuotePipeline) -> Iterator[str]:
    try:
        for text in pieces:
            yield _event("delta", {"text": text})
    except AppError as exc:
        yield _event("error", {"error": {"code": exc.code, "message": exc.message, "details": []}})
        return
    usage.estimated_cost_usd = pipeline.cost(usage)
    yield _event("done", {"usage": usage.model_dump()})


def _event(name: str, data: dict) -> str:
    return f"event: {name}\ndata: {json.dumps(data)}\n\n"
