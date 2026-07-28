import { X } from 'lucide-react'
import React from 'react'

export function CodePanel({
  code,
  onChange,
  onClose,
}: {
  code: string
  onChange: (next: string) => void
  onClose: () => void
}) {
  const [draft, setDraft] = React.useState(code)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  React.useEffect(() => {
    setDraft(code)
  }, [code])

  function handleChange(next: string) {
    setDraft(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onChange(next), 350)
  }

  React.useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-24">
      <div className="rise-in pointer-events-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--color-line)] bg-[#0e0e12] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <span className="label-mono text-white/65">source · App.jsx</span>
          <button
            type="button"
            onClick={() => {
              clearTimeout(timer.current)
              if (draft !== code) onChange(draft)
              onClose()
            }}
            aria-label="Close code"
            className="grid size-6 place-items-center rounded-md text-white/45 transition hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>
        <textarea
          value={draft}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={() => {
            clearTimeout(timer.current)
            if (draft !== code) onChange(draft)
          }}
          spellCheck={false}
          className="block h-[42vh] w-full resize-none bg-transparent p-4 font-mono text-[13px] leading-relaxed text-emerald-50/90 outline-none"
        />
      </div>
    </div>
  )
}
