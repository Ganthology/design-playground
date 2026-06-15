import React from 'react'
import { Link } from '@tanstack/react-router'
import { Plus, Trash2, GitPullRequest, GitMerge } from 'lucide-react'
import type { Creation } from '../lib/types'
import { PreviewFrame } from './PreviewFrame'

function useInView<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [inView, setInView] = React.useState(false)
  React.useEffect(() => {
    const el = ref.current
    if (!el || inView) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          io.disconnect()
        }
      },
      { rootMargin: '200px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [inView])
  return { ref, inView }
}

const STATUS: Record<Creation['status'], { dot: string; label: string; Icon?: typeof GitPullRequest }> = {
  draft: { dot: 'var(--color-draft)', label: 'draft' },
  'pr-open': { dot: 'var(--color-open)', label: 'PR open', Icon: GitPullRequest },
  merged: { dot: 'var(--color-merged)', label: 'merged', Icon: GitMerge },
}

export function GridCell({
  creation,
  index,
  onCreate,
  onDelete,
}: {
  creation?: Creation
  index: number
  onCreate: (index: number) => void
  onDelete: (id: string) => void
}) {
  const { ref, inView } = useInView<HTMLDivElement>()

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

  return (
    <div ref={ref} className="reg-marks group relative aspect-square w-full">
      <Link
        to="/c/$id"
        params={{ id: creation.id }}
        className="block size-full overflow-hidden rounded-xl border border-[var(--color-line)] bg-white shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="size-full">
          {inView ? (
            <PreviewFrame
              code={creation.code}
              config={creation.config}
              interactive={false}
              viewport={{ width: 1000, height: 1000 }}
            />
          ) : (
            <div className="shimmer size-full" />
          )}
        </div>
      </Link>

      {/* footer overlay: filename + status */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-1.5 rounded-b-xl bg-gradient-to-t from-white/95 to-white/0 px-3 pb-2 pt-6">
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: status.dot }} />
        <span className="label-mono truncate text-[var(--color-ink)]">{creation.title || 'untitled'}</span>
        {status.Icon && <status.Icon className="ml-auto size-3 shrink-0 text-[var(--color-ink-soft)]" strokeWidth={1.75} />}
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
