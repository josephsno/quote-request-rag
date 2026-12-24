# <Feature name>

## Goal

Who does this, and what they get from it, in one or two sentences.

## User flow

```mermaid
flowchart LR
  A[First screen] -->|what the person does| B[Next screen]
  B -->|error.code| A
```

## System flow

```mermaid
sequenceDiagram
  actor U as Person
  participant W as Browser (frontend)
  participant A as API /api/v1
  participant D as Database
  U->>W: what they do
  W->>A: METHOD /path
  A->>D: what it reads or writes
  A-->>W: 200 shape
  W-->>U: what they see
```

## Steps

| # | Screen (app route) | Person does | API call | They see |
| --- | --- | --- | --- | --- |
| 1 | | | | |

## Errors and edge cases

| When | `error.code` (status) | What the screen does |
| --- | --- | --- |
| | | |

## Where it lives

- Frontend: `frontend/src/features/<feature>/`
- Backend: `backend/app/<app>/`
- Tests:
- Design: `frontend/designs/screens/<screen>.html`
