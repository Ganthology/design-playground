import { createServerFn } from '@tanstack/react-start'
import { slugify, toModule, toPascalCase } from '../lib/transform'
import { STARTER_CODE, type Creation } from '../lib/types'

export type PromoteResult =
  | { ok: true; prUrl: string; routePath: string; branch: string }
  | { ok: false; error: string }

function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

async function pathExists(
  fs: typeof import('node:fs/promises'),
  filePath: string,
): Promise<boolean> {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

/** Resolve a unique PascalCase module name; append short id on collision. */
async function resolveModuleName(
  fs: typeof import('node:fs/promises'),
  path: typeof import('node:path'),
  root: string,
  title: string,
  id: string,
): Promise<string> {
  const base = toPascalCase(title || 'artboard')
  const candidates = [base, `${base}${id.slice(0, 4)}`, `${base}${id}`]
  for (const name of candidates) {
    const componentPath = path.join(root, 'src/components/generated', `${name}.tsx`)
    const routeFile = path.join(root, 'src/routes', `showcase.${name}.tsx`)
    if (!(await pathExists(fs, componentPath)) && !(await pathExists(fs, routeFile))) {
      return name
    }
  }
  return `${base}${id}`
}

export const promoteCreation = createServerFn({ method: 'POST' })
  .validator((id: string) => id)
  .handler(async ({ data: id }): Promise<PromoteResult> => {
    const fs = await import('node:fs/promises')
    const path = await import('node:path')
    const { promisify } = await import('node:util')
    const { exec } = await import('node:child_process')
    const run = promisify(exec)

    const root = process.cwd()
    const sh = (cmd: string) => run(cmd, { cwd: root, maxBuffer: 1024 * 1024 })

    const file = path.join(root, 'data', 'creations', `${id}.json`)
    let creation: Creation
    try {
      creation = JSON.parse(await fs.readFile(file, 'utf8')) as Creation
    } catch {
      return { ok: false, error: 'Creation not found.' }
    }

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

    const moduleName = await resolveModuleName(fs, path, root, creation.title, creation.id)
    const componentRel = `src/components/generated/${moduleName}.tsx`
    const routeRel = `src/routes/showcase.${moduleName}.tsx`
    const seedRel = `seeds/creations/${slugify(creation.title || moduleName)}.json`
    const routePath = `/showcase/${moduleName}`
    const branch = `playground/${moduleName}`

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

    const written: string[] = []
    let base = 'main'

    try {
      await fs.mkdir(path.join(root, 'src/components/generated'), { recursive: true })
      await fs.mkdir(path.join(root, 'seeds/creations'), { recursive: true })

      await fs.writeFile(
        path.join(root, componentRel),
        toModule(creation.code, creation.config as Record<string, unknown> | undefined),
        'utf8',
      )
      written.push(componentRel)

      await fs.writeFile(path.join(root, routeRel), routeSource, 'utf8')
      written.push(routeRel)

      const seed = {
        id: creation.id,
        title: creation.title || moduleName,
        cell: creation.cell,
        module: moduleName,
        config: creation.config ?? {},
        messages: [] as [],
        status: 'pr-open' as const,
        branch,
        filePath: componentRel,
        routePath,
        createdAt: creation.createdAt,
        updatedAt: new Date().toISOString(),
      }
      await fs.writeFile(path.join(root, seedRel), JSON.stringify(seed, null, 2) + '\n', 'utf8')
      written.push(seedRel)

      await sh('pnpm run generate-routes')

      const { stdout: baseRaw } = await sh('git rev-parse --abbrev-ref HEAD')
      base = baseRaw.trim() || 'main'
      const title = creation.title || moduleName

      await sh(`git checkout -b ${shellQuote(branch)}`)
      try {
        await sh(
          `git add -- ${shellQuote(componentRel)} ${shellQuote(routeRel)} ${shellQuote(seedRel)} src/routeTree.gen.ts`,
        )
        await sh(`git commit -m ${shellQuote(`design: ${title}`)}`)
        await sh(`git push -u origin ${shellQuote(branch)}`)
        const { stdout: prOut } = await sh(
          `gh pr create --base ${shellQuote(base)} --head ${shellQuote(branch)} --title ${shellQuote(
            `design: ${title}`,
          )} --body ${shellQuote(
            `Promoted from the design playground.\n\nLive route: \`${routePath}\`\nModule: \`${moduleName}\``,
          )}`,
        )
        const prUrl = (prOut.match(/https?:\/\/\S+/) || [''])[0]

        await sh(`git checkout ${shellQuote(base)}`)

        const next: Creation = {
          ...creation,
          status: 'pr-open',
          prUrl,
          branch,
          filePath: componentRel,
          routePath,
          updatedAt: new Date().toISOString(),
        }
        await fs.writeFile(file, JSON.stringify(next, null, 2), 'utf8')

        await fs.writeFile(
          path.join(root, seedRel),
          JSON.stringify({ ...seed, prUrl, updatedAt: next.updatedAt }, null, 2) + '\n',
          'utf8',
        )

        return { ok: true, prUrl, routePath, branch }
      } catch (inner) {
        await sh(`git checkout ${shellQuote(base)}`).catch(() => {})
        await sh(`git branch -D ${shellQuote(branch)}`).catch(() => {})
        throw inner
      }
    } catch (err) {
      await sh(`git checkout ${shellQuote(base)}`).catch(() => {})
      for (const rel of written) {
        await fs.unlink(path.join(root, rel)).catch(() => {})
      }
      const msg = err instanceof Error ? err.message : String(err)
      return { ok: false, error: msg.slice(0, 400) }
    }
  })
