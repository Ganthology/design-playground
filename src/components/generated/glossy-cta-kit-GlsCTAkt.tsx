import React from 'react'

// Glossy CTA Kit — a set of CTAs (buttons, checkbox, radio, dropdown, QR card, section)
// all wearing the Gap Callout Banner's glossy surface: a single accent colour drives a
// color-mix gradient + dual inset shadow + outer glow, with a white gloss overlay on top.
// Every variant leans into the gloss — saturated (primary), light (secondary), glass
// (outlined) — and the QR card + the QR modules themselves are glossy too.
// Re-theme the whole sheet live via the Colourway / Custom accent controls.

const controls = [
  {
    id: 'colourway',
    label: 'Colourway',
    type: 'select',
    default: 'Musician Violet',
    // Authentic accents pulled from the Gap Callout Banner (linktree-alt variants).
    options: [
      'Creator Green',
      'Musician Violet',
      'Restaurant Orange',
      'Audience Rose',
      'Fitness Lime',
      'Lead-Gen Blue',
      'Portfolio Ink',
      'Custom',
    ],
  },
  { id: 'accent', label: 'Custom accent', type: 'color', default: '#7c3aed' },
  { id: 'ctaLabel', label: 'Button label', type: 'text', default: 'Get started' },
  { id: 'checked', label: 'Checked state', type: 'toggle', default: true },
]

// Colourway name -> accent hex (matches the Gap banner's variant accents).
const PRESETS = {
  'Creator Green': '#0B6B4F',
  'Musician Violet': '#7c3aed',
  'Restaurant Orange': '#ea580c',
  'Audience Rose': '#e11d48',
  'Fitness Lime': '#65a30d',
  'Lead-Gen Blue': '#2563eb',
  'Portfolio Ink': '#171717',
}

// Lighten (pct > 0, toward #fff) or darken (pct < 0, toward #000) a hex colour.
// Used for the SVG gradient stops so the glossy QR doesn't depend on color-mix in SVG.
function shade(hex, pct) {
  const h = (hex || '#000').replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const num = parseInt(full, 16) || 0
  let r = (num >> 16) & 255
  let g = (num >> 8) & 255
  let b = num & 255
  const t = pct < 0 ? 0 : 255
  const p = Math.abs(pct) / 100
  r = Math.round((t - r) * p + r)
  g = Math.round((t - g) * p + g)
  b = Math.round((t - b) * p + b)
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)
}

// Full glossy surface driven entirely by one accent — identical engine to the Gap banner.
function glossStyle(accent) {
  return {
    background: `linear-gradient(135deg, color-mix(in oklab, ${accent}, #fff 12%), ${accent} 45%, color-mix(in oklab, ${accent}, #000 42%))`,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -16px 28px -16px rgba(0,0,0,0.55), 0 16px 34px -14px ${accent}b3`,
  }
}

// Light glossy surface — pale accent tint with the same top-rim highlight and glow.
function glossSoftStyle(accent) {
  return {
    background: `linear-gradient(135deg, #ffffff, color-mix(in oklab, ${accent}, #fff 88%) 55%, color-mix(in oklab, ${accent}, #fff 74%))`,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -10px 18px -14px ${accent}66, 0 8px 18px -12px ${accent}59`,
  }
}

// Glassy surface — translucent accent fill, crisp accent border, soft reflection.
function glossGlassStyle(accent) {
  return {
    background: `linear-gradient(135deg, color-mix(in oklab, ${accent} 16%, transparent), color-mix(in oklab, ${accent} 6%, transparent))`,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.6), 0 6px 16px -12px ${accent}66`,
    border: `1.5px solid ${accent}`,
  }
}

// Top gloss + soft light bloom for the 3D feel — sits above the fill, ignores clicks.
function GlossOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{
        background:
          'radial-gradient(120% 90% at 12% -20%, rgba(255,255,255,0.35), transparent 55%), linear-gradient(180deg, rgba(255,255,255,0.12), transparent 40%)',
      }}
    />
  )
}

// Small monospace label that titles each group on the sheet.
function GroupLabel({ children }) {
  return (
    <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-400 mb-2.5">{children}</p>
  )
}

const CheckIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" className="relative size-3.5 shrink-0">
    <path d="M3.5 8.5l3 3 6-7" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const Chevron = ({ open }) => (
  <svg viewBox="0 0 16 16" fill="none" className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}>
    <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

// Static, deterministic QR-like texture rendered glossy: dark glossy modules, accent-glossy
// finder squares, and a faint diagonal sheen across the whole code.
function FauxQR({ accent }) {
  const N = 21
  const isFinder = (x, y) =>
    (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7)
  const cells = []
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (isFinder(x, y)) continue
      if ((x * 5 + y * 3 + ((x * y) % 7)) % 2 === 0) {
        cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" rx="0.18" />)
      }
    }
  }
  const Finder = ({ x, y }) => (
    <g transform={`translate(${x} ${y})`}>
      <rect x="0" y="0" width="7" height="7" rx="1.6" fill="url(#qrFinder)" />
      <rect x="1" y="1" width="5" height="5" rx="1" fill="#ffffff" />
      <rect x="2" y="2" width="3" height="3" rx="0.7" fill="url(#qrFinder)" />
    </g>
  )
  return (
    <svg viewBox="0 0 21 21" className="size-full block" shapeRendering="geometricPrecision">
      <defs>
        <linearGradient id="qrModule" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4b4b52" />
          <stop offset="55%" stopColor="#1f1f24" />
          <stop offset="100%" stopColor="#0a0a0c" />
        </linearGradient>
        <linearGradient id="qrFinder" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={shade(accent, 20)} />
          <stop offset="50%" stopColor={accent} />
          <stop offset="100%" stopColor={shade(accent, -38)} />
        </linearGradient>
        <linearGradient id="qrSheen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g fill="url(#qrModule)">{cells}</g>
      <Finder x={0} y={0} />
      <Finder x={14} y={0} />
      <Finder x={0} y={14} />
      <rect x="0" y="0" width="21" height="21" fill="url(#qrSheen)" className="pointer-events-none" />
    </svg>
  )
}

function Check({ label, checked, onToggle, accent }) {
  return (
    <button onClick={onToggle} className="flex items-center gap-2.5 text-left">
      <span
        className="relative grid size-5 place-items-center overflow-hidden rounded-md transition-colors"
        style={checked ? glossStyle(accent) : { background: '#fff', border: `1.5px solid ${accent}40` }}
      >
        {checked && <GlossOverlay />}
        {checked && <CheckIcon />}
      </span>
      <span className="text-sm text-neutral-700">{label}</span>
    </button>
  )
}

function Radio({ label, selected, onSelect, accent }) {
  return (
    <button onClick={onSelect} className="flex items-center gap-2.5 text-left">
      <span
        className="relative grid size-5 place-items-center overflow-hidden rounded-full transition-colors"
        style={selected ? glossStyle(accent) : { background: '#fff', border: `1.5px solid ${accent}40` }}
      >
        {selected && <GlossOverlay />}
        {selected && <span className="relative size-1.5 rounded-full bg-white" />}
      </span>
      <span className="text-sm text-neutral-700">{label}</span>
    </button>
  )
}

function App({ config = {} }) {
  const { useState } = React
  const colourway = config.colourway ?? 'Musician Violet'
  const customAccent = config.accent ?? '#7c3aed'
  const ctaLabel = config.ctaLabel ?? 'Get started'

  // Custom colourway reads the colour control; named presets use their hex.
  const accent = colourway === 'Custom' ? customAccent : PRESETS[colourway] ?? '#7c3aed'

  const [chkA, setChkA] = useState(config.checked ?? true)
  const [chkB, setChkB] = useState(false)
  const [choice, setChoice] = useState('Business')
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState('Personal')

  // Keep the first checkbox in sync with the Checked-state control.
  React.useEffect(() => {
    setChkA(config.checked ?? true)
  }, [config.checked])

  const plans = ['Personal', 'Business', 'Enterprise']

  return (
    <div className="min-h-screen w-full bg-neutral-100 p-10 flex items-start justify-center">
      <div className="w-full max-w-2xl">
        <div className="mb-7">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-400">Glossy CTA Kit</p>
          <h1 className="mt-1 text-lg font-semibold text-neutral-900">A set of CTAs in the Gap banner style</h1>
        </div>

        <div className="grid grid-cols-1 gap-7">
          {/* Buttons — all glossy: saturated / light / glass */}
          <section>
            <GroupLabel>Buttons</GroupLabel>
            <div className="flex flex-wrap items-center gap-3">
              <button
                className="relative overflow-hidden rounded-xl px-4 py-2.5 text-sm font-medium text-white"
                style={glossStyle(accent)}
              >
                <GlossOverlay />
                <span className="relative drop-shadow-sm">{ctaLabel}</span>
              </button>
              <button
                className="relative overflow-hidden rounded-xl px-4 py-2.5 text-sm font-medium"
                style={{ ...glossSoftStyle(accent), color: accent }}
              >
                <GlossOverlay />
                <span className="relative">{ctaLabel}</span>
              </button>
              <button
                className="relative overflow-hidden rounded-xl px-4 py-2.5 text-sm font-medium"
                style={{ ...glossGlassStyle(accent), color: accent }}
              >
                <GlossOverlay />
                <span className="relative">{ctaLabel}</span>
              </button>
            </div>
          </section>

          {/* Selection — checkbox + radio */}
          <section className="grid grid-cols-2 gap-6">
            <div>
              <GroupLabel>Checkbox</GroupLabel>
              <div className="space-y-2.5">
                <Check label="Email me product updates" checked={chkA} onToggle={() => setChkA((v) => !v)} accent={accent} />
                <Check label="I agree to the terms" checked={chkB} onToggle={() => setChkB((v) => !v)} accent={accent} />
              </div>
            </div>
            <div>
              <GroupLabel>Radio</GroupLabel>
              <div className="space-y-2.5">
                {plans.map((opt) => (
                  <Radio key={opt} label={opt} selected={choice === opt} onSelect={() => setChoice(opt)} accent={accent} />
                ))}
              </div>
            </div>
          </section>

          {/* Dropdown — gloss fill on the active item */}
          <section>
            <GroupLabel>Dropdown</GroupLabel>
            <div className="relative w-60">
              <button
                onClick={() => setOpen((o) => !o)}
                className="flex w-full items-center justify-between rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-800"
              >
                <span>{picked}</span>
                <span style={{ color: accent }}>
                  <Chevron open={open} />
                </span>
              </button>
              {open && (
                <div className="absolute z-10 mt-1.5 w-full overflow-hidden rounded-xl border border-neutral-200 bg-white p-1 shadow-lg">
                  {plans.map((opt) => {
                    const active = opt === picked
                    return (
                      <button
                        key={opt}
                        onClick={() => {
                          setPicked(opt)
                          setOpen(false)
                        }}
                        className={`relative flex w-full items-center justify-between overflow-hidden rounded-lg px-3 py-2 text-sm ${active ? 'text-white' : 'text-neutral-700 hover:bg-neutral-100'}`}
                        style={active ? glossStyle(accent) : undefined}
                      >
                        {active && <GlossOverlay />}
                        <span className="relative drop-shadow-sm">{opt}</span>
                        {active && <CheckIcon />}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Surfaces — glossy QR card + section */}
          <section className="grid grid-cols-2 gap-6">
            <div className="relative overflow-hidden rounded-2xl p-4 text-white" style={glossStyle(accent)}>
              <GlossOverlay />
              <p className="relative font-mono text-[9px] uppercase tracking-[0.2em] text-white/80">Scan to pay</p>
              <div
                className="relative mt-3 rounded-xl p-3"
                style={{ background: 'rgba(255,255,255,0.16)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)' }}
              >
                <div
                  className="aspect-square w-full rounded-lg bg-white p-2.5"
                  style={{ boxShadow: '0 6px 14px -8px rgba(0,0,0,0.5)' }}
                >
                  <FauxQR accent={accent} />
                </div>
              </div>
              <p className="relative mt-3 text-[12.5px] font-medium leading-snug text-white drop-shadow-sm">Point your camera to open the link</p>
            </div>

            <div className="relative overflow-hidden rounded-2xl p-4 text-white" style={glossStyle(accent)}>
              <GlossOverlay />
              <p className="relative font-mono text-[9px] uppercase tracking-[0.2em] text-white/80">Limited time</p>
              <p className="relative mt-1 text-[13px] font-semibold leading-snug drop-shadow-sm">Upgrade your plan today</p>
              <p className="relative mt-1 text-[12px] leading-snug text-white/85">Unlock every CTA in this kit with a single accent colour.</p>
              <button className="relative mt-3 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold" style={{ color: accent }}>
                {ctaLabel}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

const __config = {
  "colourway": "Creator Green",
  "accent": "#7c3aed",
  "ctaLabel": "Get started",
  "checked": true
}

export default function PromotedDesign() {
  return <App config={__config} />
}
