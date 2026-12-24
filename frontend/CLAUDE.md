# Frontend

React + TypeScript, built with Vite. It runs in the browser and talks only to the backend's `/api/v1`. The full rules are in the Frontend section of [../docs/CONVENTIONS.md](../docs/CONVENTIONS.md); read it before changing code. What each screen does is in [../docs/flows/](../docs/flows/README.md), and how it looks is in [designs/](designs/README.md).

## Commands (from `frontend/`)

```
npm install          once, and after package.json changes
npm run dev          http://localhost:5173; /api is proxied to the backend on :8000
npm test             Vitest, no server needed (fetch is mocked)
npm run lint         ESLint, including the import rules below
npm run typecheck    tsc -b
npm run build        typecheck, then a production build in dist/
```

Start the backend first (`../.venv/Scripts/python -m uvicorn app.main:app --reload` from `backend/`), or the header badge says "API unreachable".

## Layout

```
src/
  app/          router.tsx (every route), provider.tsx, app.tsx, routes/ (thin screens)
  components/   ui/ and layout/: shared, knows nothing about products or quotes
  features/     catalog/, quotes/, health/: each with api/, components/, hooks/ as needed
  hooks/        shared hooks, such as use-typewriter.ts
  lib/          api-client.ts (the only fetch, JSON or streamed), query-client.ts
  config/       env.ts
  styles/       tokens.css (from designs/), global.css
  testing/      setup.ts, fetch.ts (mockFetch, jsonResponse, errorResponse)
  types/        api.ts (Page, ApiErrorBody, FieldProblem)
```

## Rules easiest to miss

- **Imports go shared → features → app.** A feature never imports another feature or `app/`; they meet in `app/routes/`. ESLint fails the build otherwise.
- **No `index.ts` barrels.** Import the file: `@/features/catalog/api/get-products`.
- **Files are kebab-case**, components PascalCase with named exports, one component per file.
- **Every call goes through `api` in `lib/api-client.ts`** (`api.stream()` for server-sent events), and errors are handled by `error.code` (`ApiError`). The client adds `network_error` (status 0) when the server can't be reached.
- **One file per API call** in `features/<feature>/api/`: types, fetcher, hook, and a `keys` object for the feature's query keys.
- **API types keep `snake_case`**, exactly as the backend sends them.
- **Filters, page and ids live in the URL**; server data lives in TanStack Query, not in `useState`.
- **Use the tokens** in `styles/tokens.css`, never a raw colour. Status colours always come with text.
- **A feature change updates its flow doc** in `docs/flows/` in the same PR.

## What the backend fixes

- Lists come back as `{"items", "total", "limit", "offset"}`. Page with `limit` and `offset`; the screen shows `?page=`.
- `error.message` is written for users: show it as it is. `details` lists field problems as `{field, message}`, with `field` like `body.sku`.
- Every match carries `source.document` and `source.page`. Show them, so a person can check the match. Both are `null` for a product added in the app: say "added in the app" instead.
- Link to a product by its `id` (`/catalog/products/:id`), never its SKU: SKUs can change. Each match carries `product_id`.
- An item with `status: "needs_review"` must stand out.
