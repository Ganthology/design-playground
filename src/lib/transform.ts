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
 * Convert sandbox-contract source (a bare `function App()` with React as a
 * global, no imports) into a real, importable module:
 *   - prepend `import React from 'react'` so `React.useState` etc. resolve under
 *     the automatic JSX runtime
 *   - append a default export
 * Tailwind classes are picked up by the app's own Tailwind build, so no CDN is
 * needed once the file lives in the repo.
 */
export function toModule(code: string): string {
  const body = code.trim()
  const hasReactImport = /^\s*import\s+React\b/m.test(body)
  const hasDefaultExport = /export\s+default\b/.test(body)

  const head = hasReactImport ? '' : "import React from 'react'\n\n"
  const tail = hasDefaultExport ? '' : '\n\nexport default App\n'

  return `${head}${body}${tail}`
}
