/** Cloudflare Worker bindings. Read inside request handlers only. */
export async function getWorkerEnv(): Promise<Env> {
  const { env } = await import('cloudflare:workers')
  return env
}
