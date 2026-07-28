/** Secrets / overrides from `.dev.vars` — not always emitted by `wrangler types`. */
declare namespace Cloudflare {
  interface Env {
    DATABASE_URL?: string
    GITHUB_TOKEN?: string
    PROMOTE_ENABLED?: string
  }
}
