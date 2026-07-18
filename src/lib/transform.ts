/** Make a filesystem- and URL-safe kebab slug from a free-text title. */
export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return base || 'artboard'
}

/** PascalCase module / showcase name from a free-text title (e.g. "Rainbow Border Button" → "RainbowBorderButton"). */
export function toPascalCase(input: string): string {
  const parts = input
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return 'Artboard'
  return parts
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 60) || 'Artboard'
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

/**
 * Reverse of `toModule`: strip imports and promoted wrapper so sandbox preview
 * can run the source inside PreviewFrame. Tolerant of missing `import React`,
 * `export default App`, and PromotedDesign wrappers.
 */
export function fromModule(moduleSource: string): string {
  let src = moduleSource
    .replace(/^\s*import\s+type\s+[^\n]*\n/gm, '')
    .replace(/^\s*import[^\n]*\n/gm, '')
    .replace(/\s+as CSSProperties/g, '')
    .replace(/\s+as Record<string, unknown>/g, '')

  // Strip baked PromotedDesign wrapper (with or without blank lines).
  src = src.replace(
    /\n*const __config\s*=\s*\{[\s\S]*?\}\s*\n+export\s+default\s+function\s+PromotedDesign\s*\(\s*\)\s*\{[\s\S]*?\}\s*$/m,
    '',
  )
  // Bare default export of App.
  src = src.replace(/\n*export\s+default\s+App\s*;?\s*$/m, '')
  // Default export of an anonymous wrapper that only renders App.
  src = src.replace(
    /\n*export\s+default\s+function\s+\w*\s*\(\s*\)\s*\{\s*return\s*<App\s+config=\{__config\}\s*\/>\s*\}\s*$/m,
    '',
  )
  src = src.replace(/\n*const __config\s*=\s*\{[\s\S]*?\}\s*$/m, '')

  return src.trim()
}
