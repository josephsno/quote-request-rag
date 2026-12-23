# Quote Request RAG

Turns a customer's quote request (text, PDF or email) into ranked catalog products, each with its catalog page. A portfolio demo; all data is made up.

| Folder | What | Its own guide |
| --- | --- | --- |
| `backend/` | FastAPI + hybrid search (BM25 + embeddings) | [backend/CLAUDE.md](backend/CLAUDE.md) |
| `frontend/` | not started; designs come first | [frontend/CLAUDE.md](frontend/CLAUDE.md) |
| `docs/` | [CONVENTIONS.md](docs/CONVENTIONS.md), the rules for both sides | |

Work inside one side at a time and follow its CLAUDE.md. Read [docs/CONVENTIONS.md](docs/CONVENTIONS.md) before changing code. Follow it, or update it in the same change.

## Rules for the whole repo

- The frontend talks to the backend only through `/api/v1`, and handles errors by their `error.code`. The API contract is in docs/CONVENTIONS.md.
- JSON fields are `snake_case` on both sides.
- Never commit secrets (`backend/.env`, any frontend `.env`).
- Commit messages are one imperative sentence; one change per commit.
- All companies, products and people in data and tests are made up.
