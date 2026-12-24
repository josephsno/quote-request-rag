# Quote Request RAG

Turns a customer's quote request (text, PDF or email) into ranked catalog products, each with its catalog page. A portfolio demo; all data is made up.

| Folder | What | Its own guide |
| --- | --- | --- |
| `backend/` | FastAPI + hybrid search (BM25 + embeddings) | [backend/CLAUDE.md](backend/CLAUDE.md) |
| `frontend/` | React + TypeScript (Vite), built from the mockups in `frontend/designs/` | [frontend/CLAUDE.md](frontend/CLAUDE.md) |
| `docs/` | [CONVENTIONS.md](docs/CONVENTIONS.md), the rules for both sides; [flows/](docs/flows/README.md), one flow doc per feature | |

Work inside one side at a time and follow its CLAUDE.md. Read [docs/CONVENTIONS.md](docs/CONVENTIONS.md) before changing code. Follow it, or update it in the same change.

## Rules for the whole repo

- The frontend talks to the backend only through `/api/v1`, and handles errors by their `error.code`. The API contract is in docs/CONVENTIONS.md.
- JSON fields are `snake_case` on both sides.
- Never commit secrets (`backend/.env`, any frontend `.env`).
- Commit messages are one imperative sentence; one change per commit.
- **Every feature has a flow doc** in [docs/flows/](docs/flows/README.md): what the person does, what the system does, and every `error.code` with what the screen shows. A change to a feature updates its flow doc in the same PR.
- All companies, products and people in data and tests are made up.

## Git workflow: every feature goes through a pull request

Never commit a feature straight to `main`. For each new feature or fix:

1. Start from an up-to-date main: `git switch main && git pull origin main`.
2. Branch: `git switch -c feature/<short-name>` (or `fix/<short-name>`).
3. Commit on the branch, with the feature's flow doc added or updated. Before pushing, run the checks for each side you changed: backend tests (and evals, if matching changed); frontend `npm test`, `npm run lint`, `npm run typecheck`.
4. Push and open a PR: `git push -u origin <branch>`, then `gh pr create` with a summary of what changed and how it was tested.
5. Merge it: `gh pr merge --merge --delete-branch`.
6. Go back to main and pull: `git switch main && git pull origin main`.
