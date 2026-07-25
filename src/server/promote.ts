import { createServerFn } from '@tanstack/react-start'
import { slugify, toModule } from '../lib/transform'
import type { Creation } from '../lib/types'
import { readCreation, writeCreation } from './creations.server'
import {
  createPullRequest,
  ensureBranch,
  getDefaultBranch,
  putFile,
} from './github.server'

export type PromoteResult =
  | { ok: true; prUrl: string; routePath: string; branch: string }
  | { ok: false; error: string }

export const promoteCreation = createServerFn({ method: 'POST' })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<PromoteResult> => {
    const creation = await readCreation(id)
    if (!creation) return { ok: false, error: 'Creation not found.' }

    const slug = `${slugify(creation.title || 'artboard')}-${creation.id}`
    const componentRel = `src/components/generated/${slug}.tsx`
    const routeRel = `src/routes/showcase.${slug}.tsx`
    const routePath = `/showcase/${slug}`
    const branch = `playground/${slug}`
    const title = creation.title || 'Untitled design'

    const routeSource = `import { createFileRoute } from '@tanstack/react-router'
import Design from '../components/generated/${slug}'

export const Route = createFileRoute('${routePath}')({
  component: Design,
})
`

    const componentSource = toModule(
      creation.code,
      creation.config as Record<string, unknown> | undefined,
    )

    try {
      const base = await getDefaultBranch()
      await ensureBranch(branch, base)

      await putFile({
        path: componentRel,
        content: componentSource,
        branch,
        message: `design: add ${title} component`,
      })
      await putFile({
        path: routeRel,
        content: routeSource,
        branch,
        message: `design: add ${title} showcase route`,
      })

      const pr = await createPullRequest({
        title: `design: ${title}`,
        body: `Promoted from the design playground.\n\nLive route: \`${routePath}\``,
        head: branch,
        base,
      })

      const next: Creation = {
        ...creation,
        status: 'pr-open',
        prUrl: pr.url,
        branch,
        filePath: componentRel,
        routePath,
        updatedAt: new Date().toISOString(),
      }
      await writeCreation(next)

      return { ok: true, prUrl: pr.url, routePath, branch }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { ok: false, error: msg.slice(0, 400) }
    }
  })
