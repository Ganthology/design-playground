/** SSR / Worker stand-in. Real compiler lives in the browser bundle only. */

export async function initialize(_opts?: unknown): Promise<void> {}

export async function transform(
  _source: string,
  _opts?: unknown,
): Promise<{ code: string }> {
  throw new Error('esbuild-wasm is browser-only')
}

export default ''
