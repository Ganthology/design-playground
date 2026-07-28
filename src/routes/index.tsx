import React from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { nanoid } from 'nanoid'
import { FolderInput, Plus } from 'lucide-react'
import {
  deleteCreation,
  importGeneratedModule,
  listCreationsSummary,
  listImportableModules,
  saveCreation,
  syncPrStatuses,
} from '../server/creations'
import { GridCell } from '../components/GridCell'
import { CommandRail } from '../components/BottomBar'
import { STARTER_CODE, type Creation, type CreationSummary } from '../lib/types'

const LIVE_POOL = 2

export const Route = createFileRoute('/')({
  loader: async () => {
    // Best-effort PR status sync before listing (silent on failure).
    try {
      await syncPrStatuses()
    } catch {
      /* ignore */
    }
    return listCreationsSummary()
  },
  staleTime: 30_000,
  component: Home,
})

function Home() {
  const creations = Route.useLoaderData()
  const navigate = useNavigate()
  const router = useRouter()

  const [visible, setVisible] = React.useState<Set<number>>(() => new Set())
  const [importables, setImportables] = React.useState<string[]>([])
  const [importOpen, setImportOpen] = React.useState(false)
  const [importing, setImporting] = React.useState(false)

  const byCell = React.useMemo(
    () => new Map(creations.map((c) => [c.cell, c])),
    [creations],
  )
  const maxCell = creations.length ? Math.max(...creations.map((c) => c.cell)) : -1
  const slotCount = Math.max(maxCell + 6, 15)
  const slots = React.useMemo(
    () => Array.from({ length: slotCount }, (_, i) => i),
    [slotCount],
  )

  const liveSlots = React.useMemo(() => {
    const sorted = [...visible].sort((a, b) => a - b)
    return new Set(sorted.slice(0, LIVE_POOL))
  }, [visible])

  const onVisibility = React.useCallback((index: number, isVisible: boolean) => {
    setVisible((prev) => {
      const next = new Set(prev)
      if (isVisible) next.add(index)
      else next.delete(index)
      if (next.size === prev.size && [...next].every((i) => prev.has(i))) return prev
      return next
    })
  }, [])

  const firstFreeCell = React.useCallback(() => {
    let i = 0
    while (byCell.has(i)) i++
    return i
  }, [byCell])

  const createAt = React.useCallback(
    async (cell: number) => {
      const now = new Date().toISOString()
      const creation: Creation = {
        id: nanoid(8),
        title: '',
        cell,
        code: STARTER_CODE,
        messages: [],
        config: {},
        status: 'draft',
        createdAt: now,
        updatedAt: now,
      }
      await saveCreation({ data: creation })
      navigate({ to: '/c/$id', params: { id: creation.id } })
    },
    [navigate],
  )

  const remove = React.useCallback(
    async (id: string) => {
      await deleteCreation({ data: id })
      router.invalidate()
    },
    [router],
  )

  React.useEffect(() => {
    if (!importOpen) return
    void listImportableModules().then(setImportables).catch(() => setImportables([]))
  }, [importOpen, creations.length])

  async function importModule(name: string) {
    if (importing) return
    setImporting(true)
    try {
      const res = await importGeneratedModule({ data: name })
      if (res.ok) {
        setImportOpen(false)
        await router.invalidate()
        navigate({ to: '/c/$id', params: { id: res.creation.id } })
      }
    } finally {
      setImporting(false)
    }
  }

  return (
    <main className="dot-grid relative min-h-screen w-full">
      <div className="pointer-events-none fixed left-5 top-5 z-10 select-none">
        <p className="label-mono font-semibold text-[var(--color-ink)]">design-playground</p>
        <p className="label-mono opacity-55">the drafting table</p>
      </div>

      <div className="mx-auto max-w-7xl px-5 pb-32 pt-20">
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {slots.map((i) => (
            <div key={i} className="rise-in" style={{ animationDelay: `${Math.min(i, 12) * 32}ms` }}>
              <GridCell
                creation={byCell.get(i) as CreationSummary | undefined}
                index={i}
                live={liveSlots.has(i)}
                onCreate={createAt}
                onDelete={remove}
                onVisibility={onVisibility}
              />
            </div>
          ))}
        </div>
      </div>

      {importOpen && (
        <div className="fixed bottom-24 left-1/2 z-40 w-[min(360px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-white/95 shadow-lg backdrop-blur">
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="label-mono">import from repo</span>
            <button
              type="button"
              onClick={() => setImportOpen(false)}
              className="label-mono text-ink-soft hover:text-ink"
            >
              close
            </button>
          </div>
          <ul className="max-h-56 overflow-auto py-1">
            {importables.length === 0 ? (
              <li className="px-3 py-3 text-sm text-ink-soft">No unused generated modules.</li>
            ) : (
              importables.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => void importModule(name)}
                    className="w-full px-3 py-2 text-left text-sm text-ink transition hover:bg-black/5 disabled:opacity-50"
                  >
                    {name}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}

      <CommandRail className="pl-3 pr-1.5">
        <span className="label-mono whitespace-nowrap px-1">
          {creations.length} artboard{creations.length === 1 ? '' : 's'}
        </span>
        <button
          type="button"
          onClick={() => setImportOpen((o) => !o)}
          className="flex items-center gap-1.5 rounded-[13px] border border-line bg-white/80 px-3 py-2 text-sm font-medium text-ink transition hover:bg-white"
        >
          <FolderInput className="size-4" strokeWidth={1.75} />
          Import
        </button>
        <button
          type="button"
          onClick={() => createAt(firstFreeCell())}
          className="flex items-center gap-1.5 rounded-[13px] bg-[var(--color-ink)] px-3.5 py-2 text-sm font-medium text-white transition hover:opacity-90"
        >
          <Plus className="size-4" strokeWidth={2} />
          New artboard
        </button>
      </CommandRail>
    </main>
  )
}
