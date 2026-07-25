import { getWorkerEnv } from './worker-env.server'

type GitHubJson = Record<string, unknown>

type GhInit = {
  method?: string
  query?: Record<string, string>
  body?: string
  headers?: HeadersInit
}

async function ownerRepo() {
  const env = await getWorkerEnv()
  const owner = env.GITHUB_OWNER
  const repo = env.GITHUB_REPO
  if (!owner || !repo) {
    throw new Error('GITHUB_OWNER / GITHUB_REPO are not configured.')
  }
  return { owner, repo, env }
}

function requireToken(env: Env) {
  const value = env.GITHUB_TOKEN?.trim()
  if (!value) {
    throw new Error('GITHUB_TOKEN is not set. Add it to .dev.vars or Worker secrets.')
  }
  return value
}

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(b64: string): string {
  const binary = atob(b64)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

async function gh<T>(path: string, init: GhInit = {}): Promise<T> {
  const { owner, repo, env } = await ownerRepo()
  const url = new URL(`https://api.github.com/repos/${owner}/${repo}${path}`)
  if (init.query) {
    for (const [k, v] of Object.entries(init.query)) url.searchParams.set(k, v)
  }
  const res = await fetch(url, {
    method: init.method,
    body: init.body,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${requireToken(env)}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'design-playground',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })
  if (!res.ok) {
    const errBody = await res.text().catch(() => '')
    throw new Error(`GitHub ${init.method ?? 'GET'} ${path} → ${res.status}: ${errBody.slice(0, 300)}`)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export async function getDefaultBranch(): Promise<string> {
  const repo = await gh<GitHubJson>('')
  return typeof repo.default_branch === 'string' ? repo.default_branch : 'main'
}

async function getBranchSha(branch: string): Promise<string> {
  const ref = await gh<GitHubJson>(`/git/ref/heads/${encodeURIComponent(branch)}`)
  const object = ref.object as GitHubJson | undefined
  if (typeof object?.sha !== 'string') throw new Error(`Missing sha for branch ${branch}`)
  return object.sha
}

export async function ensureBranch(branch: string, fromBranch?: string): Promise<void> {
  const base = fromBranch ?? (await getDefaultBranch())
  try {
    await getBranchSha(branch)
    return
  } catch {
    /* create below */
  }
  const sha = await getBranchSha(base)
  await gh('/git/refs', {
    method: 'POST',
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha }),
  })
}

export async function getFileText(path: string, ref: string): Promise<string | null> {
  try {
    const file = await gh<GitHubJson>(`/contents/${path.split('/').map(encodeURIComponent).join('/')}`, {
      query: { ref },
    })
    if (typeof file.content !== 'string' || file.encoding !== 'base64') return null
    return fromBase64(file.content.replace(/\n/g, ''))
  } catch {
    return null
  }
}

export async function putFile(opts: {
  path: string
  content: string
  branch: string
  message: string
}): Promise<void> {
  const apiPath = `/contents/${opts.path.split('/').map(encodeURIComponent).join('/')}`
  let sha: string | undefined
  try {
    const existing = await gh<GitHubJson>(apiPath, { query: { ref: opts.branch } })
    if (typeof existing.sha === 'string') sha = existing.sha
  } catch {
    /* new file */
  }

  await gh(apiPath, {
    method: 'PUT',
    body: JSON.stringify({
      message: opts.message,
      content: toBase64(opts.content),
      branch: opts.branch,
      ...(sha ? { sha } : {}),
    }),
  })
}

export async function createPullRequest(opts: {
  title: string
  body: string
  head: string
  base?: string
}): Promise<{ url: string; number: number }> {
  const base = opts.base ?? (await getDefaultBranch())
  const pr = await gh<GitHubJson>('/pulls', {
    method: 'POST',
    body: JSON.stringify({
      title: opts.title,
      body: opts.body,
      head: opts.head,
      base,
    }),
  })
  const url = typeof pr.html_url === 'string' ? pr.html_url : ''
  const number = typeof pr.number === 'number' ? pr.number : 0
  if (!url) throw new Error('GitHub PR create returned no html_url')
  return { url, number }
}
