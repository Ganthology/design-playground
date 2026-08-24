/**
 * Browser-only TSX compiler for draft previews.
 * SSR aliases `esbuild-wasm` to a stub so the 13 MiB wasm never enters the Worker.
 */
import * as esbuild from 'esbuild-wasm'
import wasmURL from 'esbuild-wasm/esbuild.wasm?url'
import { toSandbox } from './parse'

let initPromise: Promise<void> | null = null

/** Lazily init esbuild-wasm once per page (host-side, not in the iframe). */
function ensureEsbuild(): Promise<void> {
  if (!initPromise) {
    initPromise = esbuild.initialize({
      wasmURL,
      worker: false,
    })
  }
  return initPromise
}

export type CompileResult =
  | { ok: true; js: string }
  | { ok: false; error: string }

/**
 * Strip sandbox-illegal imports, then compile TSX → classic React.createElement JS
 * on the host. The iframe only evaluates the finished script (no Babel).
 */
export async function compileSandbox(code: string): Promise<CompileResult> {
  const source = toSandbox(code)
  try {
    await ensureEsbuild()
    const result = await esbuild.transform(source, {
      loader: 'tsx',
      jsx: 'transform',
      jsxFactory: 'React.createElement',
      jsxFragment: 'React.Fragment',
      target: 'es2018',
      sourcemap: false,
    })
    return { ok: true, js: result.code }
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    return { ok: false, error: message.slice(0, 500) }
  }
}
