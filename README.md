# design-playground

A personal drafting table for AI-generated UI. The home screen is a dotted-grid
canvas of **artboards** — each cell holds one creation. Tap an empty cell to open
a full-page editor and talk to a design agent through the bottom **command rail**;
it generates a React + Tailwind component that previews live on the canvas. When
you like one, **promote it to the codebase**: it becomes a real component + route
and opens a GitHub PR, so once merged it deploys and is consumable like any other.

## Stack

- [TanStack Start](https://tanstack.com/start) (React 19, file-based routing, server functions)
- Tailwind CSS v4
- OpenAI for generation (optional — falls back to a mock component without a key)
- Creations persist as JSON on disk under `data/creations/`

## Run

```bash
pnpm install
cp .env.example .env   # optional: add OPENAI_API_KEY to generate real components
pnpm dev               # http://localhost:3000
```

Without an API key the agent returns a templated mock component, so the canvas,
persistence and promote-to-PR flow all work day one.

### Environment

| Variable         | Default   | Notes                              |
| ---------------- | --------- | ---------------------------------- |
| `OPENAI_API_KEY` | –         | Unset → mock generator             |
| `OPENAI_MODEL`   | `gpt-4.1` | Any chat model your key can access |

## How it fits together

- `src/routes/index.tsx` — the drafting table (grid of `GridCell` artboards).
- `src/routes/c.$id.tsx` — the editor: full-page canvas + command rail + code panel.
- `src/components/PreviewFrame.tsx` — sandboxed `<iframe>` running the design via
  in-browser Babel + the Tailwind CDN. Drafts always preview from stored code here.
- `src/server/creations.ts` — disk CRUD (server functions).
- `src/server/generate.ts` — the design agent (OpenAI + mock fallback).
- `src/server/promote.ts` — writes `src/components/generated/<slug>.tsx` and
  `src/routes/showcase.<slug>.tsx`, then branches, commits, pushes and opens a PR.

## Promote → PR

Click **Create PR** in the editor. It needs `gh` authenticated and an `origin`
remote (already configured for this repo). The design lands on a `playground/<slug>`
branch as real, importable code; once the PR merges, visit `/showcase/<slug>`.
