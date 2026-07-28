import { neon, type NeonQueryFunction } from '@neondatabase/serverless'
import { getWorkerEnv } from './worker-env.server'

export type Sql = NeonQueryFunction<false, false>

export async function getSql(): Promise<Sql> {
  const env = await getWorkerEnv()
  const url = env.DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim()
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Add the Neon pooled connection string to .dev.vars (local) or `wrangler secret put DATABASE_URL` (prod).',
    )
  }
  return neon(url)
}
