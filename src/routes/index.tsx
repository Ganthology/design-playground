import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { nanoid } from 'nanoid'
import { Plus } from 'lucide-react'
import { deleteCreation, listCreations, saveCreation } from '../server/creations'
import { GridCell } from '../components/GridCell'
import { CommandRail } from '../components/BottomBar'
import { STARTER_CODE, type Creation } from '../lib/types'

export const Route = createFileRoute('/')({
  loader: () => listCreations(),
  component: Home,
})

function Home() {
  const creations = Route.useLoaderData()
  const navigate = useNavigate()
  const router = useRouter()

  const byCell = new Map(creations.map((c) => [c.cell, c]))
  const maxCell = creations.length ? Math.max(...creations.map((c) => c.cell)) : -1
  const slotCount = Math.max(maxCell + 6, 15)
  const slots = Array.from({ length: slotCount }, (_, i) => i)

  function firstFreeCell() {
    let i = 0
    while (byCell.has(i)) i++
    return i
  }

  async function createAt(cell: number) {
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
  }

  async function remove(id: string) {
    await deleteCreation({ data: id })
    router.invalidate()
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
              <GridCell creation={byCell.get(i)} index={i} onCreate={createAt} onDelete={remove} />
            </div>
          ))}
        </div>
      </div>

      <CommandRail className="pl-3 pr-1.5">
        <span className="label-mono whitespace-nowrap px-1">
          {creations.length} artboard{creations.length === 1 ? '' : 's'}
        </span>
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
