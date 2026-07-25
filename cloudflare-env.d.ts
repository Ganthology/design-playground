/** Secrets from `.dev.vars` / `wrangler secret` — not emitted by `wrangler types`. */
declare namespace Cloudflare {
  interface Env {
    GITHUB_TOKEN?: string
  }
}
