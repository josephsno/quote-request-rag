---
name: add-eval-case
description: Turn a quote request that the backend matched wrongly (or a new kind of tricky request) into a case in backend/evals/cases.json, then run the evals. Use when a match is wrong, when tuning search or extraction, or when asked to add test requests.
---

# Add an eval case

Add the case first, see it fail, then fix the code. That way the fix is measured.

1. Write the case in `backend/evals/cases.json`:

```json
{
  "id": "vague_hard_hats",
  "text": "Need 20 hard hats for site visitors",
  "expected_skus": ["HLM-WHT"],
  "not_available": 0
}
```

- `id`: `snake_case`, starting with the kind of case: `tidy_`, `vague_`, `unavailable_`, `injection_`, `mixed_`.
- `text`: what a customer would really write. Made-up names and `example.com` emails only.
- `expected_skus`: every SKU that should be ranked first, one per item the catalog sells.
- `not_available`: how many requested items the catalog doesn't sell. These must come back `needs_review`.

2. From `backend/`: `../.venv/Scripts/python -m evals.run`. Read the "To look at" list.
3. After the fix, run it again, and `python -m pytest`:
   - **"Wrong, but sure" must stay 0.** Saying `matched` for a wrong product is worse than asking a person to check.
   - Top-1 and top-3 shouldn't drop on the other cases.
4. If the README accuracy table changed, update it in the same commit.
