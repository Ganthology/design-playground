import React from 'react'

// Gap Callout Banner — recovered from linktree-alt (GapBanner + GlossSurface).
// Never lived in this repo; GlossyCTAKit only borrowed the gloss engine.
// Single accent → color-mix gradient + dual inset shadow + outer glow + white sheen.

const controls = [
  {
    id: 'colourway',
    label: 'Colourway',
    type: 'select',
    default: 'Musician Violet',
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
  {
    id: 'family',
    label: 'Family label',
    type: 'select',
    default: 'What Linktree lacks here',
    options: [
      'What Linktree lacks here',
      'What Stan Store lacks here',
      "What today's tools lack",
      'What QR-card tools lack',
    ],
  },
  {
    id: 'gap',
    label: 'Gap line',
    type: 'text',
    default: "Linktree's 9–12% commerce cut — this takes 0%.",
  },
]

const PRESETS: Record<string, string> = {
  'Creator Green': '#0B6B4F',
  'Musician Violet': '#7c3aed',
  'Restaurant Orange': '#ea580c',
  'Audience Rose': '#e11d48',
  'Fitness Lime': '#65a30d',
  'Lead-Gen Blue': '#2563eb',
  'Portfolio Ink': '#171717',
}

const SAMPLES = [
  {
    colourway: 'Creator Green',
    family: 'What Linktree lacks here',
    gap: "Linktree's 9–12% commerce cut — this takes 0%.",
  },
  {
    colourway: 'Musician Violet',
    family: 'What Linktree lacks here',
    gap: 'No auto-updating release/tour data or pre-save campaigns.',
  },
  {
    colourway: 'Restaurant Orange',
    family: 'What Linktree lacks here',
    gap: "No menu, reservation or hospitality blocks — it's just links.",
  },
  {
    colourway: 'Lead-Gen Blue',
    family: 'What Linktree lacks here',
    gap: 'Built for clicks, not lead capture, forms or messaging.',
  },
]

function glossStyle(accent: string) {
  return {
    background: `linear-gradient(135deg, color-mix(in oklab, ${accent}, #fff 12%), ${accent} 45%, color-mix(in oklab, ${accent}, #000 42%))`,
    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -16px 28px -16px rgba(0,0,0,0.55), 0 16px 34px -14px ${accent}b3`,
  }
}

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

function GapBanner({
  accent,
  family,
  gap,
}: {
  accent: string
  family: string
  gap: string
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-4 text-white"
      style={glossStyle(accent)}
    >
      <GlossOverlay />
      <p className="relative font-mono text-[9px] uppercase tracking-[0.2em] text-white/80">
        {family}
      </p>
      <p className="relative mt-1 text-[12.5px] font-medium leading-snug text-white drop-shadow-sm">
        {gap}
      </p>
    </div>
  )
}

function App({
  config = {},
}: {
  config?: {
    colourway?: string
    accent?: string
    family?: string
    gap?: string
  }
}) {
  const colourway = config.colourway ?? 'Musician Violet'
  const accent =
    colourway === 'Custom'
      ? (config.accent ?? '#7c3aed')
      : (PRESETS[colourway] ?? config.accent ?? '#7c3aed')
  const family = config.family ?? 'What Linktree lacks here'
  const gap = config.gap ?? "Linktree's 9–12% commerce cut — this takes 0%."

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-8">
      <div className="w-full max-w-md space-y-6">
        <header>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-400">
            Gap Callout Banner
          </p>
          <h1 className="mt-1 text-lg font-semibold text-neutral-900">
            Glossy callout from linktree-alt
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Source of the gloss engine reused by Glossy CTA Kit.
          </p>
        </header>

        <GapBanner accent={accent} family={family} gap={gap} />

        <div className="space-y-3">
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-400">
            Colourway samples
          </p>
          {SAMPLES.map((sample) => (
            <GapBanner
              key={sample.colourway}
              accent={PRESETS[sample.colourway]}
              family={sample.family}
              gap={sample.gap}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

const __config = {
  colourway: 'Musician Violet',
  accent: '#7c3aed',
  family: 'What Linktree lacks here',
  gap: "Linktree's 9–12% commerce cut — this takes 0%.",
}

export default function PromotedDesign() {
  return <App config={__config} />
}
