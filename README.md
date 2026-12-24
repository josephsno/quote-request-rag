# Quote Request RAG

Turns a customer's quote request (text, PDF or email) into ranked catalog products, each with the catalog page it came from.

All products, companies and requests here are made up. This is a portfolio demo, not a production system.

## How it works

1. **Read** the text from a `.txt`, `.pdf` or `.eml` file, including HTML emails and PDFs attached to emails.
2. **Extract** the requested items. OpenAI returns them in a fixed JSON structure.
3. **Search** the catalog in two ways: keywords (BM25), for exact words, and embeddings, for meaning.
4. **Rank** by joining both lists with reciprocal rank fusion. A product that lacks a size the customer asked for is marked down. When two products tie, the one with more of the customer's own words wins.
5. **Answer** with the top three products, their catalog pages, and `matched` or `needs_review`.

If the best product lacks a requested size, or isn't similar enough, the item is marked `needs_review` so a person can check it.

## Run it (Windows Command Prompt)

Needs Python 3.10 or newer for the backend (`backend\`), and Node.js 20 or newer for the frontend (`frontend\`).

```bat
python -m venv .venv
.venv\Scripts\activate
cd backend
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000/docs and upload `backend\data\requests\request.eml` to `POST /api/v1/quotes/file`.

Then, in a second window, the frontend:

```bat
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite passes `/api` on to the backend on port 8000.

It works without an API key in **offline mode**: rule-based extraction and keyword search only. To use OpenAI, put your key in `backend\.env` and restart. Never commit `.env`.

## API

| Endpoint | What it does |
| --- | --- |
| `POST /api/v1/quotes/text` | match a request sent as JSON: `{"text": "..."}` |
| `POST /api/v1/quotes/file` | match an uploaded `.txt`, `.pdf` or `.eml` (5 MB at most) |
| `POST /api/v1/quotes/summary` | stream a short summary of those results as server-sent events (written by the model, or by fixed rules offline) |
| `GET /api/v1/products?category=&q=&sku=&limit=&offset=` | browse the catalog, one page at a time; `?q=pallet truck` finds products with those words in the SKU, name, category or specs; `?sku=` finds one product by SKU |
| `GET /api/v1/products/categories` | every category that has a product, A to Z, with how many products each has |
| `GET /api/v1/products/catalog-pdf` | the catalog PDF the products came from; add `#page=4` to open page 4 |
| `POST /api/v1/products` | add a product |
| `GET /api/v1/products/{id}` | one product |
| `PATCH /api/v1/products/{id}` | change some of a product's fields, the SKU included |
| `DELETE /api/v1/products/{id}` | remove a product (soft delete: the row is kept and hidden, and its SKU can be used again) |
| `GET /api/v1/health` | status, mode, product count, and whether search is up to date |

Every product also has an `id` (a UUIDv7, so ids sort by creation time), `created_at` and `updated_at`, all in UTC.

Products are stored in a database: a SQLite file at `backend\data\app.db` by default, or any database in `DATABASE_URL`. On first start it is filled from `backend\data\catalog.pdf`. Changes made in the app are searchable in the next quote, with no restart; after changing products straight in the database, restart the backend. Delete `app.db` to start again from the PDF.

Lists come back as `{"items", "total", "limit", "offset"}`. Every error has the same shape, `{"error": {"code", "message", "details"}}`. See [docs/CONVENTIONS.md](docs/CONVENTIONS.md) for the rules the code follows.

## Accuracy

From `backend\`:

```bat
python -m evals.run
```

This runs 20 test requests in `backend\evals\cases.json`, including vague wording, items we don't sell, and an instruction hidden in a request.

| Mode | Top-1 | Top-3 | Unavailable items flagged | Wrong, but sure |
| --- | --- | --- | --- | --- |
| Offline | 17/21 (81%) | 17/21 (81%) | 4/4 | 0 |
| OpenAI | 21/21 (100%) | 21/21 (100%) | 4/4 | 0 |

Offline mode misses requests worded differently from the catalog, such as "hard hats" for "safety helmet". Embeddings are there to fix that.

The test set is small and was written alongside the code, so treat these numbers as a check for mistakes, not as proof of real-world accuracy.

## Tests

From `backend\`:

```bat
python -m pytest
```

From `frontend\`:

```bat
npm test
npm run lint
npm run typecheck
```

The OpenAI tests use a fake server, so they cost nothing.

## Docs

- [docs/CONVENTIONS.md](docs/CONVENTIONS.md): how both sides are organised and written.
- [docs/flows/](docs/flows/README.md): one flow doc per feature, with what the person does, what the system does, and every error.
- [frontend/designs/](frontend/designs/README.md): HTML mockups of every screen.

## Design choices

- **One record per product**, not fixed-size chunks, so a product is never cut in half or mixed with another.
- **Vectors in a NumPy file, one per product**, because a small catalog doesn't need a vector database. After a product changes, only that product is embedded again. For a large or often-changing catalog, I'd move to pgvector, next to the products in Postgres.
- **Products in SQLite through SQLAlchemy**, so the demo needs nothing installed and Postgres is one setting away.
- **Request text is treated as data.** The model only fills in a fixed structure and can't take actions, which limits what a hidden instruction can do.

## Limits

- Scanned PDFs need OCR, which isn't included. A scan attached to a readable email is skipped, and the results name it.
- Sizes must match exactly. "At least 1000 kg" isn't understood as a range.
- The catalog reader expects the layout in `backend/data/catalog.pdf`. A real catalog needs its own reader.
- The API has no login or rate limit, and anyone who can reach it can add, change or delete products. Add both before putting it online.
- The `needs_review` cut-offs in `backend/app/catalog/search.py` need tuning on real requests.
