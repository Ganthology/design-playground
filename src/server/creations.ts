import { createServerFn } from '@tanstack/react-start'
import type { Creation } from '../lib/types'

/** Resolve (and lazily create) the on-disk store. Server-only. */
async function store() {
  const fs = await import('node:fs/promises')
  const path = await import('node:path')
  const dir = path.join(process.cwd(), 'data', 'creations')
  await fs.mkdir(dir, { recursive: true })
  return { fs, path, dir }
}

export const listCreations = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Creation[]> => {
    const { fs, path, dir } = await store()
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
