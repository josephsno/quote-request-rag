# Designs

HTML mockups of the frontend. They are the design reference, not the app: plain HTML and one CSS file, with no build step.

## Open them

Open `index.html` in a browser. It works straight from disk; no server needed.

## How they are organised

Like a Figma file's pages:

| File | What |
| --- | --- |
| `index.html` | the cover, linking every page |
| `foundations.html` | colours, type, spacing, radius (the tokens) |
| `components.html` | every building block and its variants |
| `flows.html` | how screens connect, each step's API call, and the app's routes |
| `screens/*.html` | one file per screen, each with its states and developer notes under it |
| `preview.html` | any screen at desktop and mobile size side by side |
| `assets/design.css` | the tokens and component styles every page uses |
| `assets/logo.svg` | the logo; the app has the same file in `frontend/public/logo.svg` |
| `assets/warehouse.webp` | the home page photo; where it and the font come from is in `assets/README.md` |
| `assets/fonts/` | the heading font, Bricolage Grotesque, with its licence; the app gets it from npm |
| `assets/design.js` | design-only behaviour: the icons, clickable tabs and chips, and embed mode for previews |

Each screen page has three parts:

1. **The screen**, as the user sees it.
2. **States**: loading, empty, errors and edge cases, each labelled with the API response that causes it.
3. **Notes** (yellow): decisions a developer needs.

The dark bar at the top, the state labels and the notes are design-only; they are hidden in preview frames (`?embed=1`).

## Rules

- **Change a token in `assets/design.css`, never a colour or size on a page.** Every screen then stays consistent.
- **Icons come from one set.** Write `<i data-icon="search"></i>`, never an emoji or a symbol: those look different on each computer. The shapes are in `assets/design.js`, the same as the app's `src/components/ui/icon-shapes.ts`.
- **Use real data.** Product names, SKUs, specs and pages come from `backend/data/catalog.pdf`; error codes and messages come from the API. A mockup with invented data hides real problems, such as long names.
- **Every screen shows its states**, not only the happy path.
- **Text colours pass WCAG AA (4.5:1)** on every background. Check a new colour before using it.
- When a design changes, update the screen, its states and its notes in the same change.

The real frontend starts from these tokens and component names.
