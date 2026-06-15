/**
 * Pull the component source out of a model response. The agent is asked to reply
 * with an optional one-line title followed by a single fenced code block. We are
 * forgiving: if no fence is found we treat the whole response as code.
 */
export function parseGeneration(raw: string): { code: string; title?: string } {
  const fence = raw.match(/```(?:jsx|tsx|js|javascript)?\s*\n([\s\S]*?)```/)
  const code = (fence ? fence[1] : raw).trim()

  let title: string | undefined
  if (fence) {
    const before = raw.slice(0, fence.index ?? 0).trim()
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

  return { code, title: title || undefined }
}

/**
 * Defensive cleanup so a stray import/export from the model can't break the
 * sandbox (where React is a global and modules aren't supported).
 */
export function toSandbox(code: string): string {
  return code
    .replace(/^\s*import[^\n]*\n/gm, '')
    .replace(/export\s+default\s+function/g, 'function')
    .replace(/export\s+default\s+App\s*;?/g, '')
    .replace(/export\s+default\s+/g, 'const __preview_default = ')
    .replace(/export\s+(function|const|let|var|class)/g, '$1')
    .trim()
}
