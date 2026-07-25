import { fromModule } from '../lib/transform'
import type { Creation } from '../lib/types'
import { getFileText } from './github.server'
import { getWorkerEnv } from './worker-env.server'

const PREFIX = 'creations/'

function keyFor(id: string) {
  return `${PREFIX}${id}.json`
}

export async function readCreation(id: string): Promise<Creation | null> {
  const env = await getWorkerEnv()
  const object = await env.CREATIONS.get(keyFor(id))
  if (!object) return null
  try {
    return JSON.parse(await object.text()) as Creation
  } catch {
    return null
  }
}

export async function writeCreation(creation: Creation): Promise<void> {
  const env = await getWorkerEnv()
  await env.CREATIONS.put(keyFor(creation.id), JSON.stringify(creation, null, 2), {
    httpMetadata: { contentType: 'application/json' },
  })
}

async function listCreationKeys(): Promise<string[]> {
  const env = await getWorkerEnv()
  const keys: string[] = []
  let cursor: string | undefined
  do {
    const page = await env.CREATIONS.list({ prefix: PREFIX, cursor })
    for (const obj of page.objects) {
      if (obj.key.endsWith('.json')) keys.push(obj.key)
    }
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return keys
}

export async function listAllCreations(): Promise<Creation[]> {
  const env = await getWorkerEnv()
  const keys = await listCreationKeys()
  const items = await Promise.all(
    keys.map(async (key) => {
      try {
        const object = await env.CREATIONS.get(key)
        if (!object) return null
        return JSON.parse(await object.text()) as Creation
      } catch {
        return null
      }
    }),
  )
  return (items.filter(Boolean) as Creation[]).sort((a, b) => a.cell - b.cell)
}

export async function deleteCreationRecord(id: string): Promise<void> {
  const env = await getWorkerEnv()
  await env.CREATIONS.delete(keyFor(id))
}

export async function overlayGitHubCode(creation: Creation): Promise<Creation> {
  if (creation.status === 'draft' || !creation.filePath) return creation
  const ref =
    creation.status === 'pr-open' && creation.branch ? creation.branch : 'main'
  const text = await getFileText(creation.filePath, ref)
  if (!text) return creation
  return { ...creation, code: fromModule(text) }
}
