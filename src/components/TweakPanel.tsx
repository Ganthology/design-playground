import { RotateCcw, Sliders, X } from 'lucide-react'
import type { Control, ConfigValues, GradientValue, JsonValue } from '../lib/controls'

function ColorField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const v = typeof value === 'string' ? value : '#000000'
  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={v}
        onChange={(e) => onChange(e.target.value)}
        className="size-7 shrink-0 cursor-pointer rounded-md border border-line bg-transparent p-0"
        aria-label="Colour"
      />
      <input
        value={v}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
        className="w-full rounded-md border border-line bg-white px-2 py-1 font-mono text-xs text-ink outline-none focus:border-accent"
      />
    </div>
  )
}

function Field({
  control,
  value,
  onChange,
}: {
  control: Control
  value: JsonValue | undefined
  onChange: (v: JsonValue) => void
}) {
  const label = control.label || control.id

  switch (control.type) {
    case 'color':
      return (
        <Block label={label}>
          <ColorField value={value as string} onChange={onChange} />
        </Block>
      )

    case 'gradient': {
      const g: GradientValue = {
        start: '#000000',
        stop: '#ffffff',
        angle: 135,
        ...(typeof value === 'object' && value ? (value as GradientValue) : {}),
      }
      return (
        <Block label={label}>
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="label-mono mb-1 opacity-70">start</p>
                <ColorField value={g.start} onChange={(start) => onChange({ ...g, start } as JsonValue)} />
              </div>
              <div>
                <p className="label-mono mb-1 opacity-70">stop</p>
                <ColorField value={g.stop} onChange={(stop) => onChange({ ...g, stop } as JsonValue)} />
              </div>
            </div>
            <Slider
              value={g.angle ?? 135}
              min={0}
              max={360}
              step={1}
              unit="deg"
              onChange={(angle) => onChange({ ...g, angle } as JsonValue)}
            />
          </div>
        </Block>
      )
    }

    case 'range':
      return (
        <Block label={label} aside={`${fmt(value, control.default)}${control.unit ?? ''}`}>
          <Slider
            value={Number(value ?? control.default ?? 0)}
            min={control.min ?? 0}
            max={control.max ?? 100}
            step={control.step ?? 1}
            onChange={onChange}
          />
        </Block>
      )

    case 'number':
      return (
        <Block label={label}>
          <input
            type="number"
            value={Number(value ?? control.default ?? 0)}
            min={control.min}
            max={control.max}
            step={control.step}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
          />
        </Block>
      )

    case 'select':
      return (
        <Block label={label}>
          <select
            value={String(value ?? control.default ?? '')}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
          >
            {(control.options ?? []).map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </Block>
      )

    case 'toggle': {
      const on = Boolean(value ?? control.default)
      return (
        <div className="flex items-center justify-between py-1">
          <span className="text-sm text-ink">{label}</span>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            onClick={() => onChange(!on)}
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-black/15'}`}
          >
            <span
              className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${on ? 'translate-x-4' : 'translate-x-0.5'}`}
            />
          </button>
        </div>
      )
    }

    default:
      return (
        <Block label={label}>
          <input
            value={String(value ?? control.default ?? '')}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-md border border-line bg-white px-2 py-1.5 text-sm text-ink outline-none focus:border-accent"
          />
        </Block>
      )
  }
}

function Block({ label, aside, children }: { label: string; aside?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="label-mono">{label}</p>
        {aside && <span className="label-mono opacity-70">{aside}</span>}
      </div>
      {children}
    </div>
  )
}

function Slider({
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 w-full cursor-pointer accent-[var(--color-accent)]"
      />
      {unit && <span className="label-mono w-10 shrink-0 text-right">{value}{unit}</span>}
    </div>
  )
}

function fmt(value: unknown, fallback: unknown) {
  const n = Number(value ?? fallback ?? 0)
  return Number.isInteger(n) ? n : Math.round(n * 100) / 100
}

export function TweakPanel({
  controls,
  values,
  onChange,
  onReset,
  onClose,
}: {
  controls: Control[]
  values: ConfigValues
  onChange: (id: string, value: JsonValue) => void
  onReset: () => void
  onClose: () => void
}) {
  return (
    <aside className="fixed right-0 top-0 z-30 flex h-screen w-[320px] flex-col border-l border-line bg-paper/90 shadow-[-12px_0_32px_rgba(24,24,27,0.06)] backdrop-blur-xl">
      <header className="flex items-center justify-between border-b border-line px-4 pb-3 pt-5">
        <div className="flex items-center gap-2">
          <Sliders className="size-4 text-ink-soft" strokeWidth={1.75} />
          <span className="text-sm font-medium text-ink">Tweak</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset to defaults"
            className="grid size-7 place-items-center rounded-md text-ink-soft transition hover:bg-black/5 hover:text-ink"
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-7 place-items-center rounded-md text-ink-soft transition hover:bg-black/5 hover:text-ink"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
        {controls.length === 0 ? (
          <p className="text-sm leading-relaxed text-ink-soft">
            This design hasn’t declared any controls yet. Ask the agent to “add tweakable controls” and they’ll appear here.
          </p>
        ) : (
          controls.map((c) => (
            <Field key={c.id} control={c} value={values[c.id]} onChange={(v) => onChange(c.id, v)} />
          ))
        )}
      </div>
    </aside>
  )
}
