# Feature flows

One file per feature, describing what a person does and what the system does in reply, from the first click to the last API call. These files sit next to the code in git, and a pull request that changes a feature updates its flow doc in the same change, so a reviewer sees both together.

| Flow | Feature | Screens | API |
| --- | --- | --- | --- |
| [quote-a-request.md](quote-a-request.md) | Turn a customer's request into products | New quote → Results → Product | `POST /quotes/text`, `POST /quotes/file` |
| [manage-catalog.md](manage-catalog.md) | Add, change, remove and browse products | Catalog → Product → Add / Edit | `GET/POST /products`, `GET /products/categories`, `GET /products/catalog-pdf`, `GET/PATCH/DELETE /products/{id}` |

## Writing one

Copy [_template.md](_template.md) to `docs/flows/<feature>.md` (kebab-case, named after what the person is trying to do) and add a row to the table above. Each flow doc has the same sections, in this order:

1. **Goal**: who does it and why, in one or two sentences.
2. **User flow**: a Mermaid `flowchart` of the screens and the person's choices, including the ways out (errors, cancel, back).
3. **System flow**: a Mermaid `sequenceDiagram` from the browser through the API to the database or other services, for the main path.
4. **Steps**: a table of each step, with its screen and app route, the API call, and what the person sees.
5. **Errors and edge cases**: each `error.code` the steps can get back, and what the screen does with it. Also empty, loading and "not found" states.
6. **Where it lives**: the frontend feature folder, backend app, tests and design mockup, as links.

## Rules

- **Mermaid, not pictures.** GitHub draws Mermaid blocks in Markdown itself, and a text diagram changes in the same diff as the code. Never commit a screenshot of a diagram.
- **Name real things**: the real screen names from [frontend/designs/](../../frontend/designs/), the real app routes, the real endpoint and `error.code`. If a name in the doc isn't in the code, one of them is wrong.
- **Keep the diagram small.** Show the main path and the ways out. Detail goes in the Steps and Errors tables, not in a 40-box chart.
- **Every `error.code` an endpoint can return shows up** in the Errors table, with what the person sees. Codes are listed in [CONVENTIONS.md](../CONVENTIONS.md#errors).
- **Describe what happens, not what is planned.** Write the doc for the code in the same pull request; mark a part not built yet with *(not built yet)*.
