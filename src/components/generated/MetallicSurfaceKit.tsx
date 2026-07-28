import React from 'react'

// Metallic Surface Kit — brushed foil with grain, anisotropic streaks, and a
// light that tracks the pointer (plus a slow idle drift). No flat candy gradients.

const controls = [
  {
    id: 'metal',
    label: 'Metal',
    type: 'select',
    default: 'Champagne',
    options: ['Champagne', 'Graphite', 'Copper', 'Holographic', 'Ink Violet'],
  },
  {
    id: 'grain',
    label: 'Grain',
    type: 'range',
    default: 0.72,
    min: 0.25,
    max: 1,
    step: 0.05,
  },
  {
    id: 'sheenSpeed',
    label: 'Idle drift',
    type: 'range',
    default: 4.5,
    min: 2,
    max: 8,
    step: 0.25,
    unit: 's',
  },
  {
    id: 'ctaLabel',
    label: 'CTA label',
    type: 'text',
    default: 'Claim access',
  },
]

type MetalPreset = {
  label: string
  /** Dense cylindrical stops: deep → mid → hot specular → mid → deep */
  stops: string[]
  ink: string
  stage: string
  glow: string
  iridescent?: boolean
}

const METALS: Record<string, MetalPreset> = {
  Champagne: {
    label: 'Champagne',
    stops: [
      '#1a1208',
      '#3a2a14',
      '#6b4e28',
      '#a67c3d',
      '#d4b06a',
      '#f7ecd0',
      '#fff8e8',
      '#e8d09a',
      '#b8924e',
      '#5c4320',
      '#24180c',
    ],
    ink: '#1a140c',
    stage: '#090807',
    glow: '#a67c3d',
  },
  Graphite: {
    label: 'Graphite',
    stops: [
      '#050506',
      '#161618',
      '#2a2a2e',
      '#4a4a52',
      '#8a8a94',
      '#d8d8de',
      '#f4f4f6',
      '#b0b0b8',
      '#5c5c66',
      '#222226',
      '#0a0a0c',
    ],
    ink: '#09090b',
    stage: '#060607',
    glow: '#71717a',
  },
  Copper: {
    label: 'Copper',
    stops: [
      '#1a0a06',
      '#3b1510',
      '#6b2414',
      '#9a3b1a',
      '#c45c28',
      '#e8a06a',
      '#fde0c8',
      '#d47840',
      '#8a3418',
      '#3a120c',
      '#140805',
    ],
    ink: '#1c0a06',
    stage: '#0a0604',
    glow: '#c2410c',
  },
  Holographic: {
    label: 'Holographic',
    stops: [
      '#1a0010',
      '#ff0080',
      '#ff4d00',
      '#ffcc00',
      '#34c759',
      '#00c7be',
      '#0a84ff',
      '#bf5af2',
      '#ff0080',
      '#120018',
    ],
    ink: '#050508',
    stage: '#040406',
    glow: '#bf5af2',
    iridescent: true,
  },
  'Ink Violet': {
    label: 'Ink Violet',
    stops: [
      '#080414',
      '#160c2e',
      '#2a1a5c',
      '#4c2f9e',
      '#7c5cbf',
      '#c4b5fd',
      '#f0eaff',
      '#a78bfa',
      '#5b21b6',
      '#1e1040',
      '#0c0618',
    ],
    ink: '#0c0618',
    stage: '#05040a',
    glow: '#7c3aed',
  },
}

/** Tiny fractal-noise tile — soft-light over metal = real foil grain. */
const NOISE_URI =
  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

function metalGradient(stops: string[], angle: number) {
  const n = stops.length - 1
  const parts = stops.map((c, i) => `${c} ${(i / n) * 100}%`)
  return `linear-gradient(${angle}deg, ${parts.join(', ')})`
}

function brushGrain(angle: number) {
  // Visible anisotropic brush — fine + medium streaks (real foil tooth).
  return [
    `repeating-linear-gradient(${angle}deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 2px)`,
    `repeating-linear-gradient(${angle + 2}deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 1px, transparent 1px, transparent 3px)`,
    `repeating-linear-gradient(${angle - 1}deg, rgba(255,255,255,0.07) 0px, transparent 1px, transparent 5px, rgba(0,0,0,0.1) 5px, transparent 6px)`,
  ].join(', ')
}

function MetalFill({
  preset,
  speed,
  grain,
  className = '',
  children,
  as: Tag = 'div',
  style,
  interactive = true,
  ...rest
}: {
  preset: MetalPreset
  speed: number
  grain: number
  className?: string
  children?: React.ReactNode
  as?: 'div' | 'button' | 'span' | 'a'
  style?: React.CSSProperties
  interactive?: boolean
  [key: string]: unknown
}) {
  const ref = React.useRef<HTMLElement | null>(null)
  const [spot, setSpot] = React.useState({ x: 42, y: 28 })
  const angle = preset.iridescent ? 118 : 112

  function onMove(e: React.PointerEvent) {
    if (!interactive) return
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setSpot({
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
    })
  }

  return (
    <Tag
      ref={ref as never}
      className={`metal-surface relative overflow-hidden ${preset.iridescent ? 'metal-iridescent' : ''} ${className}`}
      onPointerMove={onMove}
      style={{
        backgroundImage: metalGradient(preset.stops, angle),
        backgroundSize: preset.iridescent ? '240% 240%' : '100% 100%',
        animationDuration: `${speed}s`,
        ...style,
      }}
      {...rest}
    >
      {/* Brushed anisotropic grain — hard-light so tooth reads at a glance */}
      <span
        className="pointer-events-none absolute inset-0 mix-blend-hard-light"
        style={{
          backgroundImage: brushGrain(angle - 6),
          opacity: 0.35 + grain * 0.55,
        }}
        aria-hidden
      />

      {/* Fractal noise — coarse foil tooth */}
      <span
        className="pointer-events-none absolute inset-0 mix-blend-overlay"
        style={{
          backgroundImage: NOISE_URI,
          backgroundSize: '180px 180px',
          opacity: 0.35 + grain * 0.55,
          filter: 'contrast(1.5) brightness(1.05)',
        }}
        aria-hidden
      />

      {/* Fine scratch noise */}
      <span
        className="pointer-events-none absolute inset-0 mix-blend-soft-light"
        style={{
          backgroundImage: NOISE_URI,
          backgroundSize: '42px 42px',
          opacity: grain * 0.75,
          filter: 'contrast(1.8)',
        }}
        aria-hidden
      />

      {/* Stretched anisotropic highlight (brushed-metal glint) */}
      <span
        className="pointer-events-none absolute inset-0 mix-blend-screen"
        style={{
          background: `linear-gradient(${angle}deg,
            transparent 0%,
            transparent 38%,
            rgba(255,255,255,0.04) 44%,
            rgba(255,255,255,0.22) 49%,
            rgba(255,255,255,0.05) 54%,
            transparent 62%,
            transparent 100%)`,
          opacity: 0.9,
        }}
        aria-hidden
      />

      {/* Ambient cylindrical rim */}
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          background: `
            radial-gradient(120% 80% at 50% -30%, rgba(255,255,255,0.22), transparent 55%),
            linear-gradient(180deg, rgba(255,255,255,0.12) 0%, transparent 30%, transparent 70%, rgba(0,0,0,0.42) 100%)
          `,
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.5), inset 0 -1px 0 rgba(0,0,0,0.55), inset 0 -22px 32px -20px rgba(0,0,0,0.6)',
        }}
        aria-hidden
      />

      {/* Pointer specular — elongated like brushed metal, not a soft blob */}
      <span
        className="pointer-events-none absolute inset-0 mix-blend-screen"
        style={{
          background: `radial-gradient(ellipse 18% 120% at ${spot.x}% ${spot.y}%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.2) 18%, transparent 52%)`,
          opacity: 0.95,
        }}
        aria-hidden
      />

      {/* Slow idle sheen band */}
      <span
        className="metal-sheen pointer-events-none absolute inset-0 mix-blend-soft-light"
        style={{ animationDuration: `${speed}s` }}
        aria-hidden
      />

      {children != null ? <span className="relative z-[1]">{children}</span> : null}
    </Tag>
  )
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500">{children}</p>
  )
}

function App({ config = {} }: { config?: Record<string, unknown> }) {
  const metalKey = (config.metal as string) ?? 'Champagne'
  const speed = (config.sheenSpeed as number) ?? 4.5
  const grain = (config.grain as number) ?? 0.72
  const ctaLabel = (config.ctaLabel as string) || 'Claim access'
  const preset = METALS[metalKey] ?? METALS.Champagne
  const darkInk = preset.label === 'Champagne' || preset.label === 'Graphite'

  return (
    <div
      className="min-h-screen w-full text-neutral-100"
      style={{
        background: `
          radial-gradient(90% 60% at 8% 0%, ${preset.glow}26, transparent 55%),
          radial-gradient(70% 50% at 100% 100%, ${preset.stops[2]}18, transparent 45%),
          ${preset.stage}
        `,
      }}
    >
      <style>{`
        @keyframes metal-sheen-sweep {
          0% { transform: translateX(-130%) skewX(-16deg); opacity: 0; }
          12% { opacity: 0.7; }
          40% { opacity: 0.35; }
          100% { transform: translateX(230%) skewX(-16deg); opacity: 0; }
        }
        @keyframes metal-iridescent {
          0% { background-position: 0% 35%; }
          50% { background-position: 100% 65%; }
          100% { background-position: 0% 35%; }
        }
        @keyframes metal-rise {
          from { opacity: 0; transform: translateY(8px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes metal-pulse-ring {
          0%, 100% { transform: scale(1); opacity: 0.4; }
          50% { transform: scale(1.05); opacity: 0.75; }
        }
        .metal-surface {
          isolation: isolate;
          -webkit-font-smoothing: antialiased;
        }
        .metal-sheen {
          background: linear-gradient(
            105deg,
            transparent 38%,
            rgba(255,255,255,0.08) 44%,
            rgba(255,255,255,0.42) 49%,
            rgba(255,255,255,0.1) 54%,
            transparent 62%
          );
          animation-name: metal-sheen-sweep;
          animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
          animation-iteration-count: infinite;
        }
        .metal-iridescent {
          animation-name: metal-iridescent;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .metal-rise {
          animation: metal-rise 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .metal-press { transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1); }
        .metal-press:active { transform: scale(0.97); }
        @media (prefers-reduced-motion: reduce) {
          .metal-sheen, .metal-iridescent, .metal-rise { animation: none !important; }
          .metal-press:active { transform: none; }
        }
      `}</style>

      <header className="border-b border-white/10 px-6 py-6 md:px-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-neutral-500">Metallic Surface Kit</p>
        <h1 className="mt-2 max-w-xl font-serif text-3xl tracking-tight text-white md:text-4xl">
          Foil with tooth
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-neutral-400">
          Brushed grain, fractal noise, dense specular stops — move over a surface to catch the light.
        </p>
      </header>

      <div className="grid gap-8 px-6 py-8 md:px-10 lg:grid-cols-[1fr_1.15fr] lg:gap-10">
        <section className="metal-rise space-y-8" style={{ animationDelay: '40ms' }}>
          <div>
            <GroupLabel>Primary CTA</GroupLabel>
            <MetalFill
              as="button"
              type="button"
              preset={preset}
              speed={speed}
              grain={grain}
              className="metal-press inline-flex items-center justify-center rounded-2xl px-7 py-3.5 text-sm font-semibold tracking-wide"
              style={{
                color: darkInk ? preset.ink : '#fff',
                textShadow: darkInk
                  ? '0 1px 0 rgba(255,255,255,0.35)'
                  : '0 1px 2px rgba(0,0,0,0.45)',
                boxShadow: `0 20px 44px -18px ${preset.glow}b3, 0 1px 0 rgba(255,255,255,0.25) inset`,
              }}
            >
              {ctaLabel}
            </MetalFill>
            <div className="mt-3 flex flex-wrap gap-3">
              <MetalFill
                as="button"
                type="button"
                preset={preset}
                speed={speed * 1.1}
                grain={grain}
                className="metal-press rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-white"
                style={{ textShadow: '0 1px 2px rgba(0,0,0,0.4)' }}
              >
                Join waitlist
              </MetalFill>
              <button
                type="button"
                className="metal-press rounded-full border border-white/15 bg-white/[0.04] px-5 py-2 text-xs font-medium text-neutral-200 transition hover:bg-white/[0.08]"
                style={{
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.1), 0 0 0 1px ${preset.glow}40`,
                }}
              >
                Secondary
              </button>
            </div>
          </div>

          <div>
            <GroupLabel>Badges</GroupLabel>
            <div className="flex flex-wrap gap-2.5">
              {['Limited foil', 'Edition 04', 'Hot stamp'].map((label, i) => (
                <MetalFill
                  key={label}
                  as="span"
                  preset={preset}
                  speed={speed + i * 0.35}
                  grain={grain}
                  className="inline-flex rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white"
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.45)' }}
                >
                  {label}
                </MetalFill>
              ))}
            </div>
          </div>

          <div>
            <GroupLabel>Pulse mark</GroupLabel>
            <div className="relative inline-flex size-24 items-center justify-center">
              <span
                className="absolute inset-0 rounded-full opacity-35"
                style={{
                  background: metalGradient(preset.stops, 90),
                  animation: `metal-pulse-ring ${speed * 0.9}s ease-in-out infinite`,
                  filter: 'blur(12px)',
                }}
              />
              <MetalFill
                preset={preset}
                speed={speed}
                grain={Math.min(0.95, grain + 0.15)}
                className="size-16 rounded-full"
                style={{ boxShadow: `0 14px 32px -10px ${preset.glow}` }}
              />
            </div>
          </div>
        </section>

        <section className="metal-rise space-y-6" style={{ animationDelay: '120ms' }}>
          <div>
            <GroupLabel>Feature card</GroupLabel>
            <div className="overflow-hidden rounded-3xl border border-white/10 bg-neutral-950/85 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.85)]">
              <MetalFill
                preset={preset}
                speed={speed}
                grain={grain}
                className="h-32 w-full"
              />
              <div className="space-y-3 p-6">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-500">
                  {preset.label} · brushed
                </p>
                <h2 className="text-xl font-semibold tracking-tight text-white">Surface with real tooth</h2>
                <p className="text-sm leading-relaxed text-neutral-400">
                  Noise + brush lines + pointer specular — closer to stamped foil than a flat gradient fill.
                </p>
                <MetalFill
                  as="button"
                  type="button"
                  preset={preset}
                  speed={speed}
                  grain={grain}
                  className="metal-press mt-2 inline-flex rounded-xl px-4 py-2.5 text-sm font-medium text-white"
                  style={{ textShadow: '0 1px 2px rgba(0,0,0,0.4)' }}
                >
                  Open sample
                </MetalFill>
              </div>
            </div>
          </div>

          <div>
            <GroupLabel>Strip + chip</GroupLabel>
            <div className="flex flex-col gap-3 sm:flex-row">
              <MetalFill
                preset={preset}
                speed={speed * 0.95}
                grain={grain}
                className="flex min-h-[96px] flex-1 items-end rounded-2xl p-4"
              >
                <span
                  className="text-sm font-semibold tracking-tight text-white"
                  style={{ textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}
                >
                  Season drop · live sheen
                </span>
              </MetalFill>
              <MetalFill
                preset={preset}
                speed={speed * 1.2}
                grain={Math.min(0.95, grain + 0.1)}
                className="flex w-full items-center justify-center rounded-2xl px-4 py-6 sm:w-36"
              >
                <span className="font-mono text-xs uppercase tracking-[0.18em] text-white/95">01</span>
              </MetalFill>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

const __config = {
  metal: 'Champagne',
  grain: 0.72,
  sheenSpeed: 4.5,
  ctaLabel: 'Claim access',
}

export default function PromotedDesign() {
  return <App config={__config} />
}
