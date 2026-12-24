# Conventions

How code in this repo is organised and written. Follow these for new code. If a rule gets in the way, change the rule here in the same commit, so this file stays true.

The backend sections are settled. The frontend section will be filled in once the designs are agreed.

## Repo layout

```
backend/              Python API (FastAPI)
  app/
    main.py           the project: builds the app, mounts each app's routes, health check
    core/             shared by every app, knows nothing about products or quotes
      config.py       every setting, read from the environment
      exceptions.py   AppError and its subclasses (no FastAPI)
      handlers.py     turns exceptions into the error format; responses() for /docs
      pagination.py   Paging, Page[T], page_of(), paginate()
      database.py     Database (engine and sessions)
      models.py       Model: the base every table inherits (UUID id, timestamps, soft delete)
      ids.py          uuid7(): ids that sort by creation time
      schemas.py      field types shared by schemas, such as UtcDatetime
    catalog/          products: stored in the database, searched, managed through the API
      models.py  schemas.py  services.py  loader.py  search.py  text.py  deps.py  routes.py
    quotes/           quote requests: reading files, extracting items, matching them
      schemas.py  pipeline.py  llm.py  offline.py  readers.py  deps.py  routes.py
  tests/              mirrors app/: tests/catalog/, tests/quotes/, conftest.py, test_main.py
  evals/              accuracy checks on evals/cases.json
  scripts/            one-off tools, such as making the demo catalog
  data/               catalog.pdf, sample requests (all made up), and app.db (local, not committed)
frontend/             (to come)
docs/                 this file
```

The backend is split into **apps by feature**, the way Django does it. Each app holds the same kinds of file:

| File | Holds | Django equivalent | Imports FastAPI? |
| --- | --- | --- | --- |
| `models.py` | database tables (SQLAlchemy), only if the app stores data | `models.py` | no |
| `schemas.py` | Pydantic shapes the API sends and receives | forms / DRF serializers | no |
| `services.py` | the logic on top of the tables; the only code that reads or writes them | model managers | no |
| other logic modules (`search.py`, `pipeline.py`, ...) | the rest of the work | | no |
| `deps.py` | what its routes ask for (`Catalog`, `Pipeline`) | | yes |
| `routes.py` | its `router`: URL patterns and the functions that answer them | `views.py` + the app's `urls.py` | yes |

`main.py` plays the part of the project's `urls.py`: it mounts each app's router under `/api/v1`.

**Routes stay thin.** A route takes the HTTP input, calls one service method and returns the result. Logic lives in services, so the pipeline, scripts and tests can use it without HTTP.

**Tables and API shapes are separate** (`ProductRecord` in `models.py`, `Product` in `schemas.py`), so either can change without forcing the other to.

**Apps only import downwards:** `quotes` → `catalog` → `core`. Catalog never imports quotes, and core imports no app. If two apps need the same thing, it moves down to core.

**FastAPI stays at the edge:** only `routes.py`, `deps.py`, `core/handlers.py`, `core/pagination.py` and `main.py` import it. The logic can then run from a script, an eval or a test without a server.

**A new app** gets its own folder with an `__init__.py` docstring that names its URLs and what it depends on, the files above that it needs, a test folder `tests/<app>/`, and one line in `main.py` to mount its router.

## Database

- `core/database.py` gives a `Database`: one per process, created at startup. SQLite by default, at `backend/data/app.db`; set `DATABASE_URL` for anything else, such as Postgres.
- **Every table subclasses `Model`** ([backend/app/core/models.py](../backend/app/core/models.py)), never `Base` directly. That gives it, without declaring them:

  | Column | What |
  | --- | --- |
  | `id` | the primary key: a UUIDv7, made in Python. These sort by creation time, so `order_by(X.id)` is creation order. |
  | `created_at` | set once, when the row is added (UTC) |
  | `updated_at` | set again on every change made through SQLAlchemy (UTC) |
  | `deleted_at` | empty while the row is live; set by `soft_delete()` |

- **Deleting is soft.** Call `record.soft_delete()`, never `session.delete()`. Every query on a `Model` table leaves deleted rows out on its own; to include them, add `.execution_options(include_deleted=True)`, and say why in a comment.
- **A unique column must be unique among live rows only**, with a partial unique index (`postgresql_where` and `sqlite_where` set to `deleted_at IS NULL`), or a deleted row blocks its value forever. See `uq_products_live_sku` in `catalog/models.py`.
- In the API, send `id`, `created_at` and `updated_at`, with times as `UtcDatetime` (`core/schemas.py`), so they end in `Z` from any database. Don't send `deleted_at`: clients never see deleted rows.
- **Each service method is one unit of work**: `with self.database.session() as session:` commits when the block ends and rolls back if it raises. Never keep a session across requests.
- Return schemas from services (`Product.model_validate(record)`), never records, so nothing outside the service touches the database by accident.
- Tables are made with `create_all` at startup, which adds missing tables but **never changes an existing one**. Until migrations (Alembic) are set up, a change to a table means dropping it on every database that has it. That is only acceptable while the data is seed data.
- An empty database is filled from `catalog.pdf` on first start. After that, the database is the source of truth: the PDF is only an import.
- Tests and evals never use `app.db`. Tests get a fresh file under `tmp_path` (`make_settings` in `tests/conftest.py`); evals use an in-memory database filled from the PDF, so their scores stay comparable.

## URLs

- Every endpoint is under **`/api/v1`**. Only a change that breaks existing clients moves to `/api/v2`. Adding a field or an endpoint doesn't.
- **Resources are plural nouns**: `/products`, `/quotes`. No verbs such as `/getProducts` or `/runQuote`.
- **One item** is `/products/{product_id}`: the row's UUID `id`, which never changes. Name the path parameter `<thing>_id` and type it `uuid.UUID`, so a malformed id is a 422 `invalid_request`, not a 404.
- **Business keys are filters, not paths.** Find a product by SKU with `GET /products?sku=HPT-2500`, matched without regard to case. Business keys can then change (a SKU can be renamed) without breaking links.
- **Lowercase, words joined with hyphens** in paths (`/price-lists`). **No trailing slash.**
- **Filters, sorting and paging are query parameters** in `snake_case`: `?category=Lifting&limit=20&offset=40`.
- A sub-path may name a different **input form** of the same action: `POST /quotes/text` takes JSON, `POST /quotes/file` takes an upload. Both return the same `QuoteResponse`.
- **JSON fields are `snake_case`**, the same as the Python models, so nothing gets renamed between layers.

| Method | Use | Success status |
| --- | --- | --- |
| `GET` | read; never changes anything | 200 |
| `POST` | create, or run something such as a quote | 200 (nothing stored), 201 (stored) |
| `PATCH` / `DELETE` | change or remove one item | 200 / 204 |

## Errors

Every error, from our code or from FastAPI itself, has one shape ([backend/app/core/handlers.py](../backend/app/core/handlers.py)):

```json
{"error": {"code": "file_too_large", "message": "The file is larger than 5 MB.", "details": []}}
```

- `code` is `snake_case` and stable. The frontend switches on it, so never rename one.
- `message` is one plain sentence that is **safe to show a user**. It never contains stack traces, file paths, keys or another service's error text.
- `details` lists problems with single fields (`{"field": "body.text", "message": "..."}`), for validation errors.
- **Raise an `AppError` subclass** ([backend/app/core/exceptions.py](../backend/app/core/exceptions.py)), from a route or from the logic underneath. Each class carries its `status`, `code` and a default `message`. Don't build `JSONResponse`s by hand or raise `HTTPException`.
- **An error that recurs gets its own subclass in the app it belongs to**, such as `UnreadableFile` in `quotes/readers.py` or `AIUnavailable` in `quotes/llm.py`. `core/handlers.py` handles every `AppError` the same way, so nothing needs registering.
- **Wrap another library's errors where you call it.** `llm.py` turns every `OpenAIError` into `AIUnavailable`, so OpenAI's messages never reach a user.
- Anything else that escapes is a bug: it is logged and answered with `internal_error` (500).
- List a route's possible errors in `responses=responses(404, 422)` so `/docs` shows them.

Codes in use:

| Code | Status | When |
| --- | --- | --- |
| `invalid_request` | 422 | a field is missing or wrong (FastAPI validation) |
| `unreadable_file` | 422 | the upload can't be turned into text |
| `request_too_long` | 422 | the text is over `max_text_chars` |
| `file_too_large` | 413 | the upload is over `max_upload_bytes` |
| `not_found` | 404 | no such item or route |
| `sku_taken` | 409 | a product with that SKU already exists (any case) |
| `method_not_allowed` | 405 | wrong HTTP method |
| `ai_unavailable` | 502 | OpenAI failed or returned nothing usable |
| `internal_error` | 500 | a bug; the details go to the log, not the user |

## Pagination

Every endpoint that returns a list is paged, even a short one, so clients never have to change when it grows ([backend/app/core/pagination.py](../backend/app/core/pagination.py)).

- Query parameters: `limit` (1 to 100, default 20) and `offset` (default 0).
- Response: `Page[T]`, `{"items": [...], "total": 36, "limit": 20, "offset": 0}`. `total` counts every match, not just this page.
- In a route: take `page: Paging`. For a database query, pass `page.limit` and `page.offset` to the service and `return page_of(items, total, page)`. For a list already in memory, `return paginate(items, page)`. Return type `Page[Thing]`.
- **Sort in a fixed order** before paging, or items move between pages.
- Offset paging is right while lists are small and rarely change. A large or fast-changing list should use cursor paging; add it next to `paginate` when one appears.

## Reusable pieces

Use these before writing something new.

| Need | Use | Where |
| --- | --- | --- |
| the catalog in a route | `catalog: Catalog` | `app/catalog/deps.py` |
| the pipeline in a route | `pipeline: Pipeline` | `app/quotes/deps.py` |
| paging a list | `page: Paging`, `page_of()`, `paginate()`, `Page[T]` | `app/core/pagination.py` |
| sending an error | `raise NotFound(...)`, or subclass `AppError` | `app/core/exceptions.py` |
| errors in `/docs` | `responses(404, 422)` | `app/core/handlers.py` |
| a setting | add a field to `Settings`, and the variable to `.env.example` | `app/core/config.py` |
| reading or changing products | `CatalogService` | `app/catalog/services.py` |
| a database session | `with database.session() as session:` | `app/core/database.py` |
| a product, or a search result | `Product`, `ProductCreate`, `ProductUpdate`, `Match`, `Source` | `app/catalog/schemas.py` |
| counting tokens and cost | `Usage`, `OpenAIClient.with_usage()` | `app/quotes/schemas.py`, `app/quotes/llm.py` |
| anything that embeds text | the `Embedder` protocol | `app/catalog/search.py` |
| measurements and words | `normalise()`, `specs_in()`, `tokens()` | `app/catalog/text.py` |

## Code style (Python)

- Python 3.10 or newer: `str | None`, `list[str]`, `match` where it reads better.
- **Type hints on every function signature.** Pydantic models for anything that crosses the API; frozen dataclasses for internal settings.
- **Names say what a thing is**: `missing_specs`, not `ms`. Anything private to a module starts with `_`.
- **Constants are `UPPER_CASE` at the top of the module**, each with a comment on why it has that value (see `MISSING_SPEC_PENALTY` in `search.py`).
- Routes are plain `def`, not `async def`, while the work underneath is blocking (OpenAI and PDF reading). FastAPI runs them in a thread.
- Keep functions short enough to read at once. No commented-out code; git has the history.
- Lines up to about 100 characters.

## Comments and docs

- **Every module starts with a docstring**: one line on what it's for, then, if needed, a short paragraph on how or why. Route modules name their URLs in that first line.
- **A function gets a docstring when its name and types don't say everything**: what it returns, a unit, an edge case. Don't restate the name.
- **Comments explain why, not what.** `# Read one byte past the limit to tell "exactly 5 MB" from "too large"` is useful; `# read the file` isn't.
- Write plain English in short sentences. Explain a term the first time it appears (BM25, RRF).
- **Messages users see are whole sentences**, written for users: `"This PDF has no text. It may be a scan, which needs OCR."`
- Keep the README and this file current in the same commit as the change.

## Config and secrets

- All settings live in `Settings` in `core/config.py`, read from the environment or `backend/.env`.
- Every new variable goes in `.env.example` with a comment. `.env` is never committed.

## Security

- **Request text is data, never instructions.** It goes to the model inside `<request>` tags, and the model can only fill in `ExtractedRequest`.
- Limit every input: upload size, text length, page size.
- Never pass on another service's error message (see `ai_unavailable`).
- No login or rate limit yet. Add both before this goes online.

## Tests and evals

- `python -m pytest` from `backend/` runs everything offline, with no network and no cost.
- **Tests mirror the apps**: `tests/catalog/`, `tests/quotes/`, and `tests/test_main.py` for what `main.py` owns. Shared fixtures (`client`, `assert_error`, `API`, `DATA`) are in `tests/conftest.py`.
- **Each endpoint gets tests for success and for each error code it can return**, using `assert_error()`.
- Test the OpenAI path against `fake_openai()` in `tests/quotes/test_openai_path.py`, never the real API.
- When a request is matched wrongly, add it to `evals/cases.json` before fixing it, and keep **"Wrong, but sure" at 0**.

## Frontend

To be written once the designs are agreed. Until then, [frontend/CLAUDE.md](../frontend/CLAUDE.md) lists what the backend already fixes.

## Git

- Commit messages are one sentence in the imperative: `Add paged product list`, `Mark PDFs as binary so line endings are never changed`.
- One change per commit; the tests pass at each one.
