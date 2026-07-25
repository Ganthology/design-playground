/** Make a filesystem- and URL-safe slug from a free-text title. */
export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return base || 'artboard'
}

/**
 * Convert sandbox-contract source (a bare `function App({ config })` with React
 * as a global, no imports) into a real, importable module:
 *   - prepend `import React from 'react'` so `React.useState` etc. resolve under
 *     the automatic JSX runtime
 *   - export a default that bakes in the design's tweaked config, so the
 *     promoted route renders exactly what was on the canvas
 * Tailwind classes are picked up by the app's own Tailwind build, so no CDN is
 * needed once the file lives in the repo.
 */
export function toModule(code: string, config?: Record<string, unknown>): string {
  const body = code
    .replace(/^\s*import[^\n]*\n/gm, '') // drop any imports; we add React ourselves
    .replace(/\n?\s*export\s+default\s+App\s*;?\s*$/m, '') // drop a stray default export
    .trim()
  const head = "import React from 'react'\n\n"

  const hasConfig = config && Object.keys(config).length > 0
  const tail = hasConfig
    ? `\n\nconst __config = ${JSON.stringify(config, null, 2)}\n\nexport default function PromotedDesign() {\n  return <App config={__config} />\n}\n`
    : '\n\nexport default App\n'

  return `${head}${body}${tail}`
}

/** Best-effort reverse of `toModule` for reloading promoted source into the sandbox. */
export function fromModule(source: string): string {
  return source
    .replace(/^import\s+React\s+from\s+['"]react['"]\s*;?\s*\n+/m, '')
    .replace(/\n\nconst __config = [\s\S]*$/m, '')
    .replace(/\n\nexport\s+default\s+App\s*;?\s*$/m, '')
    .trim()
}
