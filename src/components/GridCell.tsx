import React from 'react'
import { Link } from '@tanstack/react-router'
import { Plus, Trash2, GitPullRequest, GitMerge } from 'lucide-react'
import type { CreationSummary } from '../lib/types'
import { PreviewFrame } from './PreviewFrame'

const GRID_VIEWPORT = { width: 1000, height: 1000 } as const

function useInViewContinuous<T extends HTMLElement>(
  onVisibility?: (visible: boolean) => void,
) {
  const ref = React.useRef<T>(null)
  const [inView, setInView] = React.useState(false)
  const onVisRef = React.useRef(onVisibility)
  onVisRef.current = onVisibility

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting)
        setInView(visible)
        onVisRef.current?.(visible)
      },
      { rootMargin: '120px', threshold: 0.05 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return { ref, inView }
}

const STATUS: Record<
  CreationSummary['status'],
  { dot: string; label: string; Icon?: typeof GitPullRequest }
> = {
  draft: { dot: 'var(--color-draft)', label: 'draft' },
  'pr-open': { dot: 'var(--color-open)', label: 'PR open', Icon: GitPullRequest },
  merged: { dot: 'var(--color-merged)', label: 'merged', Icon: GitMerge },
}

type GridCellProps = {
  creation?: CreationSummary
  index: number
  /** When true, mount a live PreviewFrame; otherwise show a static placeholder. */
  live?: boolean
  onCreate: (index: number) => void
  onDelete: (id: string) => void
  onVisibility?: (index: number, visible: boolean) => void
}

function GridCellInner({
  creation,
  index,
  live = false,
  onCreate,
  onDelete,
  onVisibility,
}: GridCellProps) {
  const report = React.useCallback(
    (visible: boolean) => onVisibility?.(index, visible),
    [index, onVisibility],
  )
  const { ref, inView } = useInViewContinuous<HTMLDivElement>(report)

  if (!creation) {
    return (
      <button
        type="button"
        onClick={() => onCreate(index)}
        aria-label="New artboard"
        className="group relative aspect-square w-full rounded-xl border border-dashed border-[var(--color-line)] transition-colors hover:border-[var(--color-line-strong)] hover:bg-white/40"
      >
        <Plus
          className="absolute left-1/2 top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 text-[var(--color-line-strong)] opacity-0 transition-opacity group-hover:opacity-100"
          strokeWidth={1.5}
        />
      </button>
    )
  }

  const status = STATUS[creation.status]
  const showLive = live && inView

  return (
    <div ref={ref} className="reg-marks group relative aspect-square w-full">
      <Link
        to="/c/$id"
        params={{ id: creation.id }}
        preload={false}
        className="block size-full overflow-hidden rounded-xl border border-[var(--color-line)] bg-white shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="size-full">
          {showLive ? (
            <PreviewFrame
              code={creation.code}
              config={creation.config}
              interactive={false}
              live
              viewport={GRID_VIEWPORT}
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-neutral-50 to-neutral-100/80 px-3">
              <span className="label-mono text-[10px] text-[var(--color-ink-soft)]">
                {creation.status}
              </span>
              <span className="line-clamp-2 text-center text-sm font-medium text-[var(--color-ink)]">
                {creation.title || 'untitled'}
              </span>
            </div>
          )}
        </div>
      </Link>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1.5 rounded-b-xl bg-gradient-to-t from-white/95 to-white/0 px-3 pb-2 pt-6">
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: status.dot }} />
        <span className="label-mono truncate text-[var(--color-ink)]">
          {creation.title || 'untitled'}
        </span>
        {status.Icon && (
          <status.Icon className="ml-auto size-3 shrink-0 text-[var(--color-ink-soft)]" strokeWidth={1.75} />
        )}
      </div>

      <button
        type="button"
        onClick={() => onDelete(creation.id)}
        aria-label="Delete artboard"
        className="absolute right-2 top-2 grid size-7 place-items-center rounded-lg border border-[var(--color-line)] bg-white/90 text-[var(--color-ink-soft)] opacity-0 shadow-sm backdrop-blur transition hover:text-red-600 group-hover:opacity-100"
      >
        <Trash2 className="size-3.5" strokeWidth={1.75} />
      </button>
    </div>
  )
}

function cellEqual(a: GridCellProps, b: GridCellProps) {
  if (a.index !== b.index || a.live !== b.live) return false
  if (a.onCreate !== b.onCreate || a.onDelete !== b.onDelete || a.onVisibility !== b.onVisibility) {
    return false
  }
  const ca = a.creation
  const cb = b.creation
  if (!ca && !cb) return true
  if (!ca || !cb) return false
  return (
    ca.id === cb.id &&
    ca.updatedAt === cb.updatedAt &&
    ca.code === cb.code &&
    ca.title === cb.title &&
    ca.status === cb.status
  )
}

export const GridCell = React.memo(GridCellInner, cellEqual)
