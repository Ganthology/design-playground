import { createServerFn } from '@tanstack/react-start'
import { nanoid } from 'nanoid'
import { fromModule } from '../lib/transform'
import type { Creation, CreationSummary } from '../lib/types'
import type { JsonValue } from '../lib/controls'

type CreationSeed = Omit<Creation, 'code'> & { module: string }

let bootstrapped = false

async function readCreations(
  fs: typeof import('node:fs/promises'),
  path: typeof import('node:path'),
  dir: string,
): Promise<Creation[]> {
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json'))
  const items = await Promise.all(
    files.map(async (f) => {
      try {
        return JSON.parse(await fs.readFile(path.join(dir, f), 'utf8')) as Creation
      } catch {
        return null
      }
    }),
  )
  return (items.filter(Boolean) as Creation[]).sort((a, b) => a.cell - b.cell)
}

function toSummary(c: Creation): CreationSummary {
  const { messages: _messages, ...rest } = c
  return rest
}

/** Copy committed seeds into data/creations when missing (merged showcase designs). */
async function bootstrapSeeds(
  fs: typeof import('node:fs/promises'),
  path: typeof import('node:path'),
  dir: string,
) {
  const seedsDir = path.join(process.cwd(), 'seeds', 'creations')
  let seedFiles: string[]
  try {
    seedFiles = (await fs.readdir(seedsDir)).filter((f) => f.endsWith('.json'))
  } catch {
    return
  }
  if (!seedFiles.length) return

  const existing = await readCreations(fs, path, dir)
  const byId = new Set(existing.map((c) => c.id))
  const usedCells = new Set(existing.map((c) => c.cell))
  const root = process.cwd()

  for (const file of seedFiles) {
    const seed = JSON.parse(await fs.readFile(path.join(seedsDir, file), 'utf8')) as CreationSeed
    if (byId.has(seed.id)) continue

    const modulePath = path.join(root, 'src', 'components', 'generated', `${seed.module}.tsx`)
    let moduleSource: string
    try {
      moduleSource = await fs.readFile(modulePath, 'utf8')
    } catch {
      continue
    }

    let cell = seed.cell
    while (usedCells.has(cell)) cell++

    const creation: Creation = {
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
    }

    await fs.writeFile(path.join(dir, `${creation.id}.json`), JSON.stringify(creation, null, 2), 'utf8')
    byId.add(creation.id)
    usedCells.add(cell)
  }
}

/** Resolve (and lazily create) the on-disk store. Server-only. */
async function store() {
  const fs = await import('node:fs/promises')
  const path = await import('node:path')
  const dir = path.join(process.cwd(), 'data', 'creations')
  await fs.mkdir(dir, { recursive: true })
  if (!bootstrapped) {
    await bootstrapSeeds(fs, path, dir)
    bootstrapped = true
  }
  return { fs, path, dir }
}

function firstFreeCell(used: Set<number>): number {
  let i = 0
  while (used.has(i)) i++
  return i
}

export const listCreations = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Creation[]> => {
    const { fs, path, dir } = await store()
    return readCreations(fs, path, dir)
  },
)

/** Home grid: omit chat messages to keep the payload small. */
export const listCreationsSummary = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CreationSummary[]> => {
    const { fs, path, dir } = await store()
    const all = await readCreations(fs, path, dir)
    return all.map(toSummary)
  },
)

export const getCreation = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<Creation | null> => {
    const { fs, path, dir } = await store()
    try {
      return JSON.parse(await fs.readFile(path.join(dir, `${id}.json`), 'utf8')) as Creation
    } catch {
      return null
    }
  })

export const saveCreation = createServerFn({ method: 'POST' })
  .validator((data: Creation) => data)
  .handler(async ({ data }): Promise<Creation> => {
    const { fs, path, dir } = await store()
    const next: Creation = { ...data, updatedAt: new Date().toISOString() }
    await fs.writeFile(path.join(dir, `${next.id}.json`), JSON.stringify(next, null, 2), 'utf8')
    return next
  })

export const deleteCreation = createServerFn({ method: 'POST' })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<{ ok: boolean }> => {
    const { fs, path, dir } = await store()
    try {
      await fs.unlink(path.join(dir, `${id}.json`))
    } catch {
      /* already gone */
    }
    return { ok: true }
  })

export type ImportResult =
  | { ok: true; creation: Creation }
  | { ok: false; error: string }

/** List generated modules that are not yet represented as artboards. */
export const listImportableModules = createServerFn({ method: 'GET' }).handler(
  async (): Promise<string[]> => {
    const { fs, path, dir } = await store()
    const root = process.cwd()
    const genDir = path.join(root, 'src', 'components', 'generated')
    let files: string[]
    try {
      files = (await fs.readdir(genDir)).filter((f) => f.endsWith('.tsx'))
    } catch {
      return []
    }

    const existing = await readCreations(fs, path, dir)
    const usedModules = new Set(
      existing
        .map((c) => c.filePath?.match(/generated\/(.+)\.tsx$/)?.[1])
        .filter(Boolean) as string[],
    )

    // Also treat seed modules as already imported.
    const seedsDir = path.join(root, 'seeds', 'creations')
    try {
      const seedFiles = (await fs.readdir(seedsDir)).filter((f) => f.endsWith('.json'))
      for (const f of seedFiles) {
        try {
          const seed = JSON.parse(await fs.readFile(path.join(seedsDir, f), 'utf8')) as {
            module?: string
          }
          if (seed.module) usedModules.add(seed.module)
        } catch {
          /* skip */
        }
      }
    } catch {
      /* no seeds */
    }

    return files
      .map((f) => f.replace(/\.tsx$/, ''))
      .filter((name) => !usedModules.has(name))
      .sort()
  },
)

/** Import a committed generated module onto the drafting table. */
export const importGeneratedModule = createServerFn({ method: 'POST' })
  .validator((moduleName: string) => moduleName)
  .handler(async ({ data: moduleName }): Promise<ImportResult> => {
    const { fs, path, dir } = await store()
    const root = process.cwd()
    const safe = moduleName.replace(/[^a-zA-Z0-9_]/g, '')
    if (!safe || safe !== moduleName) {
      return { ok: false, error: 'Invalid module name.' }
    }

    const modulePath = path.join(root, 'src', 'components', 'generated', `${safe}.tsx`)
    let moduleSource: string
    try {
      moduleSource = await fs.readFile(modulePath, 'utf8')
    } catch {
      return { ok: false, error: `Module not found: ${safe}` }
    }

    const existing = await readCreations(fs, path, dir)
    const usedCells = new Set(existing.map((c) => c.cell))
    const already = existing.find(
      (c) => c.filePath === `src/components/generated/${safe}.tsx` || c.title === safe,
    )
    if (already) {
      return { ok: true, creation: already }
    }

    const now = new Date().toISOString()
    const id = nanoid(8)
    const creation: Creation = {
      id,
      title: safe.replace(/([a-z])([A-Z])/g, '$1 $2'),
      cell: firstFreeCell(usedCells),
      code: fromModule(moduleSource),
      messages: [],
      config: {},
      status: 'merged',
      filePath: `src/components/generated/${safe}.tsx`,
      routePath: `/showcase/${safe}`,
      createdAt: now,
      updatedAt: now,
    }

    // Extract baked __config if present.
    const configMatch = moduleSource.match(/const __config\s*=\s*(\{[\s\S]*?\})\s*\n/)
    if (configMatch) {
      try {
        creation.config = JSON.parse(configMatch[1]) as Record<string, JsonValue>
      } catch {
        /* keep empty */
      }
    }

    await fs.writeFile(path.join(dir, `${id}.json`), JSON.stringify(creation, null, 2), 'utf8')
    return { ok: true, creation }
  })

/**
 * Best-effort: for pr-open creations with a PR URL, ask `gh` if the PR merged
 * and flip status on disk. Failures are silent.
 */
export const syncPrStatuses = createServerFn({ method: 'POST' }).handler(
  async (): Promise<{ updated: number }> => {
    const { fs, path, dir } = await store()
    const all = await readCreations(fs, path, dir)
    const open = all.filter((c) => c.status === 'pr-open' && c.prUrl)
    if (!open.length) return { updated: 0 }

    const { promisify } = await import('node:util')
    const { exec } = await import('node:child_process')
    const run = promisify(exec)
    let updated = 0

    for (const c of open) {
      try {
        const prNum = c.prUrl!.match(/\/pull\/(\d+)/)?.[1]
        if (!prNum) continue
        const { stdout } = await run(`gh pr view ${prNum} --json state,mergedAt`, {
          cwd: process.cwd(),
          maxBuffer: 256 * 1024,
        })
        const info = JSON.parse(stdout) as { state?: string; mergedAt?: string | null }
        if (info.state === 'MERGED' || info.mergedAt) {
          const next: Creation = {
            ...c,
            status: 'merged',
            updatedAt: new Date().toISOString(),
          }
          await fs.writeFile(path.join(dir, `${c.id}.json`), JSON.stringify(next, null, 2), 'utf8')
          updated++
        }
      } catch {
        /* best-effort */
      }
    }

    return { updated }
  },
)
