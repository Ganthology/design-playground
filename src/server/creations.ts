import { createServerFn } from '@tanstack/react-start'
import type { Creation } from '../lib/types'
import {
  deleteCreationRecord,
  listAllCreations,
  overlayGitHubCode,
  readCreation,
  writeCreation,
} from './creations.server'

export const listCreations = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Creation[]> => listAllCreations(),
)

export const getCreation = createServerFn({ method: 'GET' })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<Creation | null> => {
    const creation = await readCreation(id)
    if (!creation) return null
    return overlayGitHubCode(creation)
  })

export const saveCreation = createServerFn({ method: 'POST' })
  .validator((data: Creation) => data)
  .handler(async ({ data }): Promise<Creation> => {
    const next: Creation = { ...data, updatedAt: new Date().toISOString() }
    await writeCreation(next)
    return next
  })

export const deleteCreation = createServerFn({ method: 'POST' })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<{ ok: boolean }> => {
    await deleteCreationRecord(id)
    return { ok: true }
  })
