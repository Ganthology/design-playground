import { nanoid } from 'nanoid'
import type { JsonValue } from '../lib/controls'
import { fromModule } from '../lib/transform'
import type { ChatMessage, Creation, CreationStatus, CreationSummary } from '../lib/types'
import { getFileText } from './github.server'
import { getSql } from './db.server'
import { getWorkerEnv } from './worker-env.server'

type CreationSeed = Omit<Creation, 'code'> & { module: string }

type CreationRow = {
  id: string
  title: string
  cell: number
  code: string
  messages: ChatMessage[] | string
  config: Record<string, JsonValue> | null | string
  status: CreationStatus
  pr_url: string | null
  branch: string | null
  file_path: string | null
  route_path: string | null
  created_at: string | Date
  updated_at: string | Date
}

const seedModules = import.meta.glob('../../seeds/creations/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, CreationSeed>

const generatedRaw = import.meta.glob('../components/generated/*.tsx', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

function rawForModule(moduleName: string): string | null {
  const needle = `/${moduleName}.tsx`
  for (const [path, source] of Object.entries(generatedRaw)) {
    if (path.endsWith(needle)) return source
  }
  return null
}

function listGeneratedModuleNames(): string[] {
  return Object.keys(generatedRaw)
    .map((path) => path.match(/\/([^/]+)\.tsx$/)?.[1])
    .filter((name): name is string => Boolean(name))
    .sort()
}

function parseJsonField<T>(value: T | string | null | undefined, fallback: T): T {
  if (value == null) return fallback
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T
    } catch {
      return fallback
    }
  }
  return value
}

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

function rowToCreation(row: CreationRow): Creation {
  return {
    id: row.id,
    title: row.title,
    cell: row.cell,
    code: row.code,
    messages: parseJsonField<ChatMessage[]>(row.messages, []),
    config: parseJsonField<Record<string, JsonValue> | undefined>(row.config, undefined),
    status: row.status,
    prUrl: row.pr_url ?? undefined,
    branch: row.branch ?? undefined,
    filePath: row.file_path ?? undefined,
    routePath: row.route_path ?? undefined,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  }
}

function toSummary(c: Creation): CreationSummary {
  const { messages: _messages, ...rest } = c
  return rest
}

function firstFreeCell(used: Set<number>): number {
  let i = 0
  while (used.has(i)) i++
  return i
}

async function readAllFromDb(): Promise<Creation[]> {
  const sql = await getSql()
  const rows = (await sql`
    select *
    from creations
    order by cell asc
  `) as CreationRow[]
  return rows.map(rowToCreation)
}

/** Copy bundled seeds into Neon when missing (merged showcase designs). */
async function bootstrapSeeds(): Promise<void> {
  const seeds = Object.values(seedModules)
  if (!seeds.length) return

  const existing = await readAllFromDb()
  const byId = new Set(existing.map((c) => c.id))
  const usedCells = new Set(existing.map((c) => c.cell))

  for (const seed of seeds) {
    if (byId.has(seed.id)) continue
    const moduleSource = rawForModule(seed.module)
    if (!moduleSource) continue

    let cell = seed.cell
    while (usedCells.has(cell)) cell++

    await writeCreation({
      id: seed.id,
      title: seed.title,
      cell,
      code: fromModule(moduleSource),
      messages: seed.messages ?? [],
      config: seed.config,
      status: seed.status,
      prUrl: seed.prUrl,
      branch: seed.branch,
      filePath: seed.filePath,
      routePath: seed.routePath,
      createdAt: seed.createdAt,
      updatedAt: seed.updatedAt,
    })
    byId.add(seed.id)
    usedCells.add(cell)
  }
}

let bootstrapPromise: Promise<void> | null = null

async function ensureSeedsBootstrapped(): Promise<void> {
  if (!bootstrapPromise) bootstrapPromise = bootstrapSeeds()
  await bootstrapPromise
}

export async function listAllCreations(): Promise<Creation[]> {
  await ensureSeedsBootstrapped()
  return readAllFromDb()
}

export async function listCreationSummaries(): Promise<CreationSummary[]> {
  const all = await listAllCreations()
  return all.map(toSummary)
}

export async function readCreation(id: string): Promise<Creation | null> {
  await ensureSeedsBootstrapped()
  const sql = await getSql()
  const rows = (await sql`
    select * from creations where id = ${id} limit 1
  `) as CreationRow[]
  return rows[0] ? rowToCreation(rows[0]) : null
}

export async function writeCreation(creation: Creation): Promise<void> {
  const sql = await getSql()
  await sql`
    insert into creations (
      id, title, cell, code, messages, config, status,
      pr_url, branch, file_path, route_path, created_at, updated_at
    ) values (
      ${creation.id},
      ${creation.title},
      ${creation.cell},
      ${creation.code},
      ${JSON.stringify(creation.messages ?? [])}::jsonb,
      ${creation.config ? JSON.stringify(creation.config) : null}::jsonb,
      ${creation.status},
      ${creation.prUrl ?? null},
      ${creation.branch ?? null},
      ${creation.filePath ?? null},
      ${creation.routePath ?? null},
      ${creation.createdAt}::timestamptz,
      ${creation.updatedAt}::timestamptz
    )
    on conflict (id) do update set
      title = excluded.title,
      cell = excluded.cell,
      code = excluded.code,
      messages = excluded.messages,
      config = excluded.config,
      status = excluded.status,
      pr_url = excluded.pr_url,
      branch = excluded.branch,
      file_path = excluded.file_path,
      route_path = excluded.route_path,
      updated_at = excluded.updated_at
  `
}

export async function deleteCreationRecord(id: string): Promise<void> {
  const sql = await getSql()
  await sql`delete from creations where id = ${id}`
}

export async function overlayGitHubCode(creation: Creation): Promise<Creation> {
  if (creation.status === 'draft' || !creation.filePath) return creation
  const env = await getWorkerEnv()
  if (!env.GITHUB_TOKEN?.trim()) return creation
  const ref =
    creation.status === 'pr-open' && creation.branch ? creation.branch : 'main'
  const text = await getFileText(creation.filePath, ref)
  if (!text) return creation
  return { ...creation, code: fromModule(text) }
}

export async function isPromoteEnabled(): Promise<boolean> {
  const env = await getWorkerEnv()
  return env.PROMOTE_ENABLED === 'true'
}

export async function listImportableModuleNames(): Promise<string[]> {
  const existing = await listAllCreations()
  const used = new Set(
    existing
      .map((c) => c.filePath?.match(/generated\/(.+)\.tsx$/)?.[1])
      .filter((name): name is string => Boolean(name)),
  )
  for (const seed of Object.values(seedModules)) {
    if (seed.module) used.add(seed.module)
  }
  return listGeneratedModuleNames().filter((name) => !used.has(name))
}

export async function importGeneratedModuleByName(
  moduleName: string,
): Promise<{ ok: true; creation: Creation } | { ok: false; error: string }> {
  const safe = moduleName.replace(/[^a-zA-Z0-9_]/g, '')
  if (!safe || safe !== moduleName) return { ok: false, error: 'Invalid module name.' }

  const moduleSource = rawForModule(safe)
  if (!moduleSource) return { ok: false, error: `Module not found: ${safe}` }

  const existing = await listAllCreations()
  const already = existing.find(
    (c) => c.filePath === `src/components/generated/${safe}.tsx` || c.title === safe,
  )
  if (already) return { ok: true, creation: already }

  const now = new Date().toISOString()
  const creation: Creation = {
    id: nanoid(8),
    title: safe.replace(/([a-z])([A-Z])/g, '$1 $2'),
    cell: firstFreeCell(new Set(existing.map((c) => c.cell))),
    code: fromModule(moduleSource),
    messages: [],
    config: {},
    status: 'merged',
    filePath: `src/components/generated/${safe}.tsx`,
    routePath: `/showcase/${safe}`,
    createdAt: now,
    updatedAt: now,
  }

  const configMatch = moduleSource.match(/const __config\s*=\s*(\{[\s\S]*?\})\s*\n/)
  if (configMatch) {
    try {
      creation.config = JSON.parse(configMatch[1]) as Record<string, JsonValue>
    } catch {
      /* keep empty */
    }
  }

  await writeCreation(creation)
  return { ok: true, creation }
}

/** Best-effort PR merge sync via GitHub API when token present. */
export async function syncOpenPrStatuses(): Promise<{ updated: number }> {
  const env = await getWorkerEnv()
  if (!env.GITHUB_TOKEN?.trim()) return { updated: 0 }

  const open = (await listAllCreations()).filter((c) => c.status === 'pr-open' && c.prUrl)
  if (!open.length) return { updated: 0 }

  const { owner, repo } = {
    owner: env.GITHUB_OWNER,
    repo: env.GITHUB_REPO,
  }
  let updated = 0

  for (const c of open) {
    try {
      const prNum = c.prUrl!.match(/\/pull\/(\d+)/)?.[1]
      if (!prNum) continue
      const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls/${prNum}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'design-playground',
        },
      })
      if (!res.ok) continue
      const info = (await res.json()) as { merged?: boolean; state?: string }
      if (info.merged || info.state === 'closed') {
        // Only flip to merged when GitHub reports merged.
        if (!info.merged) continue
        await writeCreation({
          ...c,
          status: 'merged',
          updatedAt: new Date().toISOString(),
        })
        updated++
      }
    } catch {
      /* best-effort */
    }
  }

  return { updated }
}

export function generatedModuleExists(moduleName: string): boolean {
  return rawForModule(moduleName) != null
}
