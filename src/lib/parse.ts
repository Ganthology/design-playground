/**
 * Pull the component source out of a model response. The agent is asked to reply
 * with an optional one-line title followed by a single fenced code block.
 */
export function parseGeneration(raw: string): { code: string; title?: string } {
  const fences = [
    ...raw.matchAll(/```(?:jsx|tsx|js|javascript|typescript)?\s*\n([\s\S]*?)```/gi),
  ]
  // Prefer the longest fenced block that looks like a component.
  let code = ''
  if (fences.length) {
    const ranked = fences
      .map((m) => m[1].trim())
      .filter(Boolean)
      .sort((a, b) => {
        const score = (s: string) =>
          (/\bfunction\s+App\b/.test(s) ? 1000 : 0) +
          (/\bconst\s+controls\b/.test(s) ? 100 : 0) +
          s.length
        return score(b) - score(a)
      })
    code = ranked[0] ?? ''
  }

  if (!code) {
    // Last resort: strip markdown chrome and treat remainder as code.
    code = raw
      .replace(/^```[\w]*\s*/m, '')
      .replace(/```\s*$/m, '')
      .trim()
  }

  let title: string | undefined
  const firstFence = raw.match(/```(?:jsx|tsx|js|javascript|typescript)?\s*\n/)
  if (firstFence && firstFence.index != null) {
    const before = raw.slice(0, firstFence.index).trim()
    const firstLine = before.split('\n').find((l) => l.trim().length > 0)
    if (firstLine) {
      title = firstLine
        .replace(/^#+\s*/, '')
        .replace(/^(title|name)\s*[:\-]\s*/i, '')
        .replace(/[*_`"]/g, '')
        .trim()
        .slice(0, 60)
    }
  }

  // Ensure we have something that at least mentions App; otherwise keep as-is.
  return { code, title: title || undefined }
}

const HOOK_ALIASES = `const { useState, useEffect, useId, useRef, useMemo, useCallback, useLayoutEffect, useReducer, useContext } = React;`

/**
 * Defensive cleanup so a stray import/export from the model can't break the
 * sandbox (where React is a global and modules aren't supported).
 * Also aliases common hooks so agent modules that used named imports still run.
 */
export function toSandbox(code: string): string {
  const body = code
    .replace(/^\s*import\s+type\s+[^\n]*\n/gm, '')
    .replace(/^\s*import[^\n]*\n/gm, '')
    .replace(/export\s+default\s+function/g, 'function')
    .replace(/export\s+default\s+App\s*;?/g, '')
    .replace(/export\s+default\s+/g, 'const __preview_default = ')
    .replace(/export\s+(function|const|let|var|class)/g, '$1')
    .trim()

  return `${HOOK_ALIASES}\n${body}`
}

/** Strip fenced code from assistant history so we don't re-send huge blobs. */
export function stripCodeFences(content: string): string {
  return content
    .replace(/```(?:jsx|tsx|js|javascript|typescript)?\s*\n[\s\S]*?```/gi, '[code omitted]')
    .trim()
}
