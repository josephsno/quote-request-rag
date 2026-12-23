"""The HTTP API. Run with: uvicorn app.main:app --reload"""
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, UploadFile
from openai import OpenAIError
from pydantic import BaseModel, Field

from .config import settings
from .llm import ExtractionFailed
from .models import QuoteResponse
from .pipeline import QuotePipeline
from .readers import UnreadableFile, read_upload


class TextRequest(BaseModel):
    text: str = Field(min_length=1, max_length=settings.max_text_chars)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.pipeline = QuotePipeline(settings)
    yield


app = FastAPI(title="Quote request matcher", lifespan=lifespan)


# These are normal functions, not async, so FastAPI runs them in a thread and a
# slow OpenAI call does not block other requests.
@app.get("/health")
def health(request: Request):
    pipeline = request.app.state.pipeline
    return {"status": "ok", "mode": pipeline.mode, "products": len(pipeline.search.products)}


@app.post("/quotes/text", response_model=QuoteResponse)
def quote_from_text(body: TextRequest, request: Request):
    return _run(request, body.text)


@app.post("/quotes/file", response_model=QuoteResponse)
def quote_from_file(file: UploadFile, request: Request):
    data = file.file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise HTTPException(413, "The file is larger than 5 MB.")
    try:
        text = read_upload(file.filename or "", data)
    except UnreadableFile as exc:
        raise HTTPException(422, str(exc)) from exc
    if len(text) > settings.max_text_chars:
        raise HTTPException(422, "The request is too long.")
    return _run(request, text)


def _run(request: Request, text: str) -> QuoteResponse:
    try:
        return request.app.state.pipeline.run(text)
    except (OpenAIError, ExtractionFailed) as exc:
        raise HTTPException(502, "The AI service failed. Please try again.") from exc
