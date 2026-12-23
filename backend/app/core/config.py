"""Settings, read from environment variables or a .env file."""
import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]  # backend/
load_dotenv(ROOT / ".env")


def _price(name: str) -> float | None:
    value = os.getenv(name, "").strip()
    return float(value) if value else None


@dataclass(frozen=True)
class Settings:
    api_key: str = os.getenv("OPENAI_API_KEY", "").strip()
    model: str = os.getenv("OPENAI_MODEL", "").strip() or "gpt-6-luna"
    embedding_model: str = (
        os.getenv("OPENAI_EMBEDDING_MODEL", "").strip() or "text-embedding-3-small"
    )
    price_input: float | None = _price("PRICE_INPUT_PER_1M")
    price_output: float | None = _price("PRICE_OUTPUT_PER_1M")
    price_embedding: float | None = _price("PRICE_EMBEDDING_PER_1M")
    catalog_path: Path = ROOT / "data" / "catalog.pdf"
    index_dir: Path = ROOT / "data" / "index"
    max_upload_bytes: int = 5 * 1024 * 1024
    max_text_chars: int = 20_000


settings = Settings()
