# Using & adding components

There are **two kinds** of component in this repo:

1. **App UI** (`src/components/`) — the playground's own chrome (grid, command rail, panels).
2. **Designs** — AI-generated artboards that follow a sandbox contract and can be
   **promoted** into the repo as real, importable components.

---

## Designs: the sandbox contract

Every generated design is a single self-contained component rendered inside a
sandboxed iframe (`src/components/PreviewFrame.tsx`). It must:

- Be `function App({ config = {} }) { ... }` — one component (helpers may sit above it).
- Use **no `import` / `export`** statements. `React` is a global (`React.useState`, …).
- Style with **Tailwind classes only**. No external libs, CDN links, network calls or
  image URLs — use inline SVG, gradients, emoji or colour blocks. Animate with Tailwind
  classes or a `<style>` block with `@keyframes`.

### Tweak controls

A design declares its own tweakable knobs so the **Tweak panel** can render them:

```jsx
const controls = [
  { id: 'grad',  label: 'Background', type: 'gradient', default: { start: '#6366f1', stop: '#ec4899', angle: 135 } },
  { id: 'speed', label: 'Speed',      type: 'range',    default: 3, min: 0.5, max: 8, step: 0.5, unit: 's' },
  { id: 'easing',label: 'Easing',     type: 'select',   default: 'ease-in-out', options: ['linear','ease-in','ease-out','ease-in-out'] },
]

function App({ config = {} }) {
  const { start = '#6366f1', stop = '#ec4899', angle = 135 } = config.grad ?? {}
  const speed = config.speed ?? 3
  // ...apply via inline style: background, animationDuration, etc.
}
```

- Control types: `color`, `gradient` (`{start,stop,angle}`), `range` (`min/max/step/unit`),
  `number`, `select` (`options`), `toggle`, `text`.
- **Every value is read as `config.<id>` with a fallback equal to its control default**, so
  the component renders correctly with no config. Tailwind can't take runtime values, so
  drive anything a control changes with inline `style`.
- The contract and the mock are defined in `src/server/generate.ts` (`SYSTEM_PROMPT`,
  `mockGeneration`). Control types live in `src/lib/controls.ts`.

Drafts are stored as JSON in `data/creations/` (gitignored) and previewed live; tweak
values persist on `creation.config`.

---

## Promoting a design into the repo

Hit **Create PR** in the editor (`src/server/promote.ts`). It:

1. Resolves a **PascalCase** module name from the title (e.g. `RainbowBorderButton`). On
   collision, appends a short id suffix.
2. Runs `toModule()` (`src/lib/transform.ts`) → writes
   `src/components/generated/<Name>.tsx` (adds `import React`, bakes config into a default
   export).
3. Writes `src/routes/showcase.<Name>.tsx` with a **lazy** import of the design.
4. Writes/updates `seeds/creations/<kebab>.json` with a `module` field so fresh clones
   bootstrap the artboard.
5. Runs `pnpm run generate-routes`, branches `playground/<Name>`, commits, pushes, opens a
   PR with `gh`, returns to base.

Guards: only `draft` creations; empty/`STARTER_CODE` artboards are blocked; re-promote of
`pr-open`/`merged` is idempotent when metadata already exists.

After merge: import the component anywhere, or visit `/showcase/<Name>`. Home may flip
`pr-open` → `merged` via a best-effort `gh pr view` sync.

---

## Agent → playground (preferred authoring path)

Cursor/agents should write production components directly, then land them on the drafting
table via seeds (or the home **Import from repo** control).

1. Write `src/components/generated/<Name>.tsx` following the promoted shape:
   - Sandbox body (`controls` + `function App({ config })`)
   - Optional `const __config = { … }` + `export default function PromotedDesign()`
2. Write `src/routes/showcase.<Name>.tsx` (lazy import preferred; see promote template).
3. Write `seeds/creations/<kebab-name>.json`:

```json
{
  "id": "ShortId8",
  "title": "Human Title",
  "cell": 0,
  "module": "Name",
  "config": {},
  "messages": [],
  "status": "merged",
  "filePath": "src/components/generated/Name.tsx",
  "routePath": "/showcase/Name",
  "createdAt": "2026-01-01T00:00:00Z",
  "updatedAt": "2026-01-01T00:00:00Z"
}
```

4. Run `pnpm run generate-routes`.
5. Open a PR. On next playground load, `bootstrapSeeds` copies the design into
   `data/creations/` for the home grid.

Alternatively: drop the component in `generated/`, then use **Import from repo** on home
(calls `importGeneratedModule`).

---

## Adding a normal app component

- Put it in `src/components/`, React 19 + Tailwind v4 (no need to import React for JSX).
- Use the neutral tokens in `src/styles.css` (`@theme`): utilities like `bg-paper`,
  `text-ink`, `text-ink-soft`, `border-line`, `bg-accent`, and helpers `.dot-grid`,
  `.reg-marks`, `.command-rail`, `.label-mono`.
- Relative imports (match the existing files); icons from `lucide-react`.
- Keep chrome **quiet and minimal** — the generated designs are the colour in the room.

## Server functions

- Live in `src/server/*.ts` via `createServerFn` from `@tanstack/react-start`.
- Load server-only / secret deps (`node:fs`, `node:child_process`, `openai`) with **dynamic
  `import()` inside the handler** so they never leak into the client bundle.
- Return types must be **JSON-serialisable** (see `JsonValue` in `src/lib/controls.ts`).

## Commands

```bash
pnpm dev                  # http://localhost:3000
pnpm build                # production build
pnpm exec tsc --noEmit    # typecheck
pnpm run generate-routes  # regenerate the route tree after adding/removing routes
```
