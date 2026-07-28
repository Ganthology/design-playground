import { createServerFn } from '@tanstack/react-start'
import { slugify, toModule, toPascalCase } from '../lib/transform'
import { STARTER_CODE, type Creation } from '../lib/types'
import {
  generatedModuleExists,
  isPromoteEnabled,
  listAllCreations,
  readCreation,
  writeCreation,
} from './creations.server'
import {
  createPullRequest,
  ensureBranch,
  getDefaultBranch,
  putFile,
} from './github.server'

export type PromoteResult =
  | { ok: true; prUrl: string; routePath: string; branch: string }
  | { ok: false; error: string }

async function resolveModuleName(title: string, id: string): Promise<string> {
  const base = toPascalCase(title || 'artboard')
  const existing = await listAllCreations()
  const used = new Set(
    existing
      .map((c) => c.filePath?.match(/generated\/(.+)\.tsx$/)?.[1])
      .filter((name): name is string => Boolean(name)),
  )
  const candidates = [base, `${base}${id.slice(0, 4)}`, `${base}${id}`]
  for (const name of candidates) {
    if (!used.has(name) && !generatedModuleExists(name)) return name
  }
  return `${base}${id}`
}

export const promoteCreation = createServerFn({ method: 'POST' })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<PromoteResult> => {
    if (!(await isPromoteEnabled())) {
      return {
        ok: false,
        error:
          'Promote is disabled in production. Run locally with PROMOTE_ENABLED=true in .dev.vars.',
      }
    }

    const creation = await readCreation(id)
    if (!creation) return { ok: false, error: 'Creation not found.' }

    if (creation.status === 'pr-open' || creation.status === 'merged') {
      if (creation.prUrl && creation.routePath && creation.branch) {
        return {
          ok: true,
          prUrl: creation.prUrl,
          routePath: creation.routePath,
          branch: creation.branch,
        }
      }
      return { ok: false, error: 'Creation already promoted.' }
    }

    if (creation.status !== 'draft') {
      return { ok: false, error: 'Only draft creations can be promoted.' }
    }

    if (!creation.code?.trim() || creation.code.trim() === STARTER_CODE.trim()) {
      return { ok: false, error: 'Promote a real design first — empty artboard blocked.' }
    }

    const moduleName = await resolveModuleName(creation.title, creation.id)
    const componentRel = `src/components/generated/${moduleName}.tsx`
    const routeRel = `src/routes/showcase.${moduleName}.tsx`
    const seedRel = `seeds/creations/${slugify(creation.title || moduleName)}.json`
    const routePath = `/showcase/${moduleName}`
    const branch = `playground/${moduleName}`
    const title = creation.title || 'Untitled design'

    const routeSource = `import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

const Design = lazy(() => import('../components/generated/${moduleName}'))

export const Route = createFileRoute('${routePath}')({
  component: () => (
    <Suspense fallback={null}>
      <Design />
    </Suspense>
  ),
})
`

    const componentSource = toModule(
      creation.code,
      creation.config as Record<string, unknown> | undefined,
    )

    const seedSource = `${JSON.stringify(
      {
        id: creation.id,
        title: creation.title,
        cell: creation.cell,
        module: moduleName,
        config: creation.config ?? {},
        messages: [],
        status: 'pr-open',
        filePath: componentRel,
        routePath,
        createdAt: creation.createdAt,
        updatedAt: new Date().toISOString(),
      },
      null,
      2,
    )}\n`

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
      await putFile({
        path: seedRel,
        content: seedSource,
        branch,
        message: `design: add ${title} seed`,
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
