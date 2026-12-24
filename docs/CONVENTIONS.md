# Conventions

How code in this repo is organised and written. Follow these for new code. If a rule gets in the way, change the rule here in the same commit, so this file stays true.

The sections apply to both sides unless their heading names one. Every feature also has a flow doc in [docs/flows/](flows/README.md).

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
frontend/             React + TypeScript app (Vite); see the Frontend section
  designs/            HTML mockups: the look and the screens the app is built from
docs/
  CONVENTIONS.md      this file
  flows/              one flow doc per feature: what the person does and what the system does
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
- **The catalog is read from memory.** `CatalogService` loads every live product at startup and updates that copy after each saved change, so reads stay fast while a hosted database is slow or asleep. So run one backend process per database, and restart it after changing products straight in the database. This suits a small catalog; a large one would query the database and cache pages instead.
- Return schemas from services (`Product.model_validate(record)`), never records, so nothing outside the service touches the database by accident.
- Tables are made with `create_all` at startup, which adds missing tables but **never changes an existing one**. Until migrations (Alembic) are set up, a change to a table means dropping it on every database that has it. That is only acceptable while the data is seed data.
- An empty database is filled from `catalog.pdf` on first start. After that, the database is the source of truth: the PDF is only an import.
- Tests and evals never use `app.db`. Tests get a fresh file under `tmp_path` (`make_settings` in `tests/conftest.py`); evals use an in-memory database filled from the PDF, so their scores stay comparable.

## URLs

- Every endpoint is under **`/api/v1`**. Only a change that breaks existing clients moves to `/api/v2`. Adding a field or an endpoint doesn't.
- **Resources are plural nouns**: `/products`, `/quotes`. No verbs such as `/getProducts` or `/runQuote`.
- **One item** is `/products/{product_id}`: the row's UUID `id`, which never changes. Name the path parameter `<thing>_id` and type it `uuid.UUID`, so a malformed id is a 422 `invalid_request`, not a 404.
- **A fixed sub-resource of a collection** is a plain word after it, such as `GET /products/categories`. Declare it before `/{product_id}`, so the word is never read as an id.
- **Business keys are filters, not paths.** Find a product by SKU with `GET /products?sku=HPT-2500`, matched without regard to case. Business keys can then change (a SKU can be renamed) without breaking links.
- **A search box sends `?q=`**, matched word by word. The exact filter (`?sku=`) stays separate, so code that needs one product never gets a near match.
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

### Streaming answers

An endpoint that streams (today only `POST /quotes/summary`) answers `text/event-stream`, with JSON in every `data:` line:

- `delta` events carry the next piece: `{"text": "..."}`.
- The stream always ends with **`done`** (`{"usage": {...}}`) or **`error`**, whose data is the usual error body: `{"error": {"code", "message", "details"}}`.
- Anything that fails **before** the first event (bad input, OpenAI refusing to start) is an ordinary error response with its status, as for any endpoint. Start the upstream call before returning the `StreamingResponse`, so this holds.
- Send `Cache-Control: no-cache` and `X-Accel-Buffering: no`, so nothing in between holds events back.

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

- **Request text is data, never instructions.** It goes to the model inside `<request>` tags, and the model can only fill in `ExtractedRequest`. The summary model gets only the results, inside `<results>` tags, and is told the same.
- **Model output is plain text.** The frontend renders it as text, never as HTML or markdown.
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

The app in `frontend/` is **React with TypeScript, built with Vite**. It runs in the browser and talks only to the backend's `/api/v1`. Node is used only for tools (the dev server, build, tests and lint). The layout follows [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md): code is grouped by feature, the way the backend is grouped into apps.

| Need | Use | Why |
| --- | --- | --- |
| Screens and URLs | React Router (`createBrowserRouter`) | each screen has a URL, so Back, refresh and shared links work |
| Data from the API | TanStack Query | caching, loading and error states, and refetching after a change |
| Forms | plain controlled inputs | five fields don't need a form library |
| Styles | CSS Modules plus the design tokens | the tokens come from [designs/assets/design.css](../frontend/designs/assets/design.css), so the app looks like the mockups |
| Tests | Vitest and Testing Library | same config as Vite; tests use the app the way a person does |
| Lint and format | ESLint (typescript-eslint, react-hooks) and Prettier | `npm run lint` must pass before a PR |

### Layout

```
frontend/src/
  main.tsx            starts the app: mounts <App/>
  app/                the application: puts features together
    app.tsx           providers and the router
    provider.tsx      QueryClient and the other providers every screen needs
    router.tsx        every app route, and the screen it opens
    routes/           one file per screen; thin, composes features
  components/         shared UI with no knowledge of products or quotes
    ui/               button, badge, card, field, empty-state, ...
    layout/           the app shell: header, navigation, page frame
  config/             env.ts: every setting the app reads, from import.meta.env
  features/           one folder per feature, like the backend's apps
    catalog/          products: list, detail, add, edit, delete
    quotes/           new quote, processing, results
      api/            one file per API call: types, fetcher, query or mutation hook
      components/     screens' building blocks for this feature only
      hooks/  utils/  only when the feature needs them
  lib/                configured libraries: api-client.ts, query-client.ts
  styles/             tokens.css (from the designs) and global.css
  testing/            test setup and helpers
  types/              types shared by the whole app, such as api.ts (Page, ApiErrorBody)
```

**Imports only go one way: shared → features → app.** `components`, `lib`, `config`, `types` and `styles` import no feature and not `app`. A feature imports shared code, never another feature and never `app`; two features meet only in `app/routes/`. ESLint enforces this (`no-restricted-imports` in `eslint.config.js`). If two features need the same thing, it moves down to a shared folder.

**No barrel files.** Import the file itself (`@/features/catalog/api/get-products`), not an `index.ts` that re-exports a folder. Barrels slow Vite and hide where code lives.

**Imports use the `@/` alias** for anything outside the current folder (`@/lib/api-client`), and `./` inside it.

### Naming

- **Files and folders are kebab-case**: `product-table.tsx`, `get-products.ts`, `product-table.module.css`. One component per file, named in PascalCase (`ProductTable`), with a named export, not a default one.
- Hooks start with `use` (`useProducts`), and one API call's file is named after the call: `get-products.ts`, `create-product.ts`, `update-product.ts`, `delete-product.ts`, `create-quote.ts`.
- Tests sit next to what they test: `product-table.test.tsx`.

### Talking to the API

- **Every call goes through `lib/api-client.ts`.** It adds the `/api/v1` base, sends and reads JSON, and turns any error response into an `ApiError` carrying `code`, `message`, `status` and `details`. Nothing else calls `fetch`. A file the browser opens itself, such as the catalog PDF, gets its address from `apiUrl()`. When the server can't be reached at all, the client uses its own code, `network_error` (status 0).
- **A streamed answer is read with `api.stream()`**, an async generator of `{event, data}`. It throws an `error` event as `ApiError`, and a stream cut before `done` as `network_error`, so callers handle a stream's failures the same way as any call's. Streamed text that arrives in bursts is shown with `useTypewriter` (`hooks/`), which tests turn off.
- **Decide on `error.code`, never on `error.message` or the status alone.** Show `message` as it is: the backend writes it for users.
- **One file per API call in `features/<feature>/api/`**, holding its request and response types, the fetcher, and its TanStack Query hook (`useProducts`, `useCreateProduct`). Query keys come from one `keys` object per feature, so a change can invalidate the right lists.
- **API types mirror the backend's schemas, `snake_case` included.** Don't rename fields to camelCase; a field then means the same thing on both sides.
- Lists use `Page<T>` from `types/api.ts` and page with `limit` and `offset`. A screen shows `?page=` in its URL and works out the offset from it.

### Screens and state

- **State a person could share goes in the URL**: filters, page, the product open. `useSearchParams` for filters and paging, a path parameter for ids.
- Server data lives in TanStack Query, not in `useState` or a store. There is no global store until a screen needs one.
- **Every screen that loads data handles four states**: loading, error (by `error.code`), empty and loaded. The designs show each one.
- Link to products by `id` (`/catalog/products/:id`), never by SKU.

### Styles

- `styles/tokens.css` holds the design tokens (colours, type, spacing, radius, shadow) as CSS variables, copied from the designs. **Use a token, never a raw colour or pixel value** that a token already covers.
- Each component has its own `<name>.module.css`. Class names describe what a thing is (`.card`, `.status`), not how it looks (`.blue`).
- Status colours carry meaning: `--matched` for matched, `--review` for needs review, `--danger` for errors. Always add text or an icon too, never colour alone.
- `--font-heading` is for `h1`, `h2` and the app's name; everything else uses the system font. It is served by the app itself, never from a font service.
- A screen with a page title starts with a dark band, from `PageHead` (or `Band` for a layout of its own). `data-tone="dark"` gives the tokens light values there, so the same components work on it; never restyle a component for the band.
- `--brand` and `--brand-soft`, the logo's green, are decoration on white: never text, and never a sign of a match, which is `--matched`. On the dark band, green is the accent.
- Icons come from one set, through `<Icon name="…" />` in `components/ui/icon.tsx`, never an emoji or a text symbol: those look different on each computer. Screen readers skip an icon, so its meaning is always in words too.
- Keep WCAG AA contrast (4.5:1 for text). The tokens already pass; a new colour must too.

### Accessibility

- Use the real element: `<button>` to do something, `<a>`/`<Link>` to go somewhere, `<label>` on every input.
- Everything works with the keyboard, with a visible focus ring.
- Loading and toast messages are announced (`role="status"`), errors with `role="alert"`.

### Comments and docs

The rules in [Comments and docs](#comments-and-docs) apply. In TypeScript a module or exported function that isn't obvious from its name gets a `/** ... */` comment, which editors show on hover.

### Commands

From `frontend/`: `npm run dev` (port 5173; `/api` is proxied to the backend on port 8000), `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`. A PR passes all of them.

## Feature flows

Every feature has a flow doc in [docs/flows/](flows/README.md): a Mermaid diagram of what the person does, another of what the system does in reply, a steps table, and every `error.code` with what the screen does. **A pull request that adds or changes a feature adds or updates its flow doc in the same change.** The README there says how to write one, and `_template.md` is the starting point.

## Git

- Commit messages are one sentence in the imperative: `Add paged product list`, `Mark PDFs as binary so line endings are never changed`.
- One change per commit; the tests pass at each one.
