import { createServerFn } from '@tanstack/react-start'
import { slugify, toModule } from '../lib/transform'
import type { Creation } from '../lib/types'

export type PromoteResult =
  | { ok: true; prUrl: string; routePath: string; branch: string }
  | { ok: false; error: string }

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

    // Load the creation.
    const file = path.join(root, 'data', 'creations', `${id}.json`)
    let creation: Creation
    try {
      creation = JSON.parse(await fs.readFile(file, 'utf8')) as Creation
    } catch {
      return { ok: false, error: 'Creation not found.' }
    }

    const slug = `${slugify(creation.title || 'artboard')}-${creation.id}`
    const componentRel = `src/components/generated/${slug}.tsx`
    const routeRel = `src/routes/showcase.${slug}.tsx`
    const routePath = `/showcase/${slug}`
    const branch = `playground/${slug}`

    const routeSource = `import { createFileRoute } from '@tanstack/react-router'
import Design from '../components/generated/${slug}'

export const Route = createFileRoute('${routePath}')({
  component: Design,
})
`

    try {
      // Write the real, importable files.
      await fs.mkdir(path.join(root, 'src/components/generated'), { recursive: true })
      await fs.writeFile(
        path.join(root, componentRel),
        toModule(creation.code, creation.config as Record<string, unknown> | undefined),
        'utf8',
      )
      await fs.writeFile(path.join(root, routeRel), routeSource, 'utf8')

      // Branch, commit, push, open PR — then return to the base branch.
      const { stdout: baseRaw } = await sh('git rev-parse --abbrev-ref HEAD')
      const base = baseRaw.trim() || 'main'
      const title = creation.title || 'Untitled design'

      await sh(`git checkout -b ${branch}`)
      try {
        await sh(`git add -- "${componentRel}" "${routeRel}" src/routeTree.gen.ts`)
        await sh(`git commit -m ${JSON.stringify(`design: ${title}`)}`)
        await sh(`git push -u origin ${branch}`)
        const { stdout: prOut } = await sh(
          `gh pr create --base ${base} --head ${branch} --title ${JSON.stringify(
            `design: ${title}`,
          )} --body ${JSON.stringify(`Promoted from the design playground.\n\nLive route: \`${routePath}\``)}`,
        )
        const prUrl = (prOut.match(/https?:\/\/\S+/) || [''])[0]

        await sh(`git checkout ${base}`)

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

        return { ok: true, prUrl, routePath, branch }
      } catch (inner) {
        // Roll back to the base branch so the dev server stays clean.
        await sh(`git checkout ${base}`).catch(() => {})
        await sh(`git branch -D ${branch}`).catch(() => {})
        throw inner
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { ok: false, error: msg.slice(0, 400) }
    }
  })
