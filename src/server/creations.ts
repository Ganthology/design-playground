import { createServerFn } from '@tanstack/react-start'
import type { Creation, CreationSummary } from '../lib/types'
import {
  deleteCreationRecord,
  importGeneratedModuleByName,
  isPromoteEnabled,
  listAllCreations,
  listCreationSummaries,
  listImportableModuleNames,
  overlayGitHubCode,
  readCreation,
  syncOpenPrStatuses,
  writeCreation,
} from './creations.server'

export type ImportResult =
  | { ok: true; creation: Creation }
  | { ok: false; error: string }

export const listCreations = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Creation[]> => listAllCreations(),
)

/** Home grid: omit chat messages to keep the payload small. */
export const listCreationsSummary = createServerFn({ method: 'GET' }).handler(
  async (): Promise<CreationSummary[]> => listCreationSummaries(),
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

export const listImportableModules = createServerFn({ method: 'GET' }).handler(
  async (): Promise<string[]> => listImportableModuleNames(),
)

export const importGeneratedModule = createServerFn({ method: 'POST' })
  .validator((moduleName: string) => moduleName)
  .handler(async ({ data: moduleName }): Promise<ImportResult> => {
    return importGeneratedModuleByName(moduleName)
  })

export const syncPrStatuses = createServerFn({ method: 'POST' }).handler(
  async (): Promise<{ updated: number }> => syncOpenPrStatuses(),
)

export const getPromoteEnabled = createServerFn({ method: 'GET' }).handler(
  async (): Promise<boolean> => isPromoteEnabled(),
)
