import type { CSSProperties } from 'react'

// Rainbow Border Button — a pill with a conic rainbow ring that spins a full 360°
// on hover and rewinds in reverse on hover-out. The trick is a registered
// `@property --rainbow-angle` driven by a CSS *transition* (not a keyframe loop):
// hover sets it to 360deg, releasing hover lets it transition back to 0deg, so the
// spin naturally reverses. A blurred copy of the same gradient sits behind as a glow.
// Three fills (Light / Dark / Glass) plus live controls for palette, speed, border
// width, corners and glow.

const controls = [
  { id: 'label', label: 'Button label', type: 'text', default: 'Sign up' },
  {
    id: 'palette',
    label: 'Rainbow',
    type: 'select',
    default: 'Spectrum',
    options: ['Spectrum', 'Sunset', 'Ocean', 'Candy'],
  },
  { id: 'speed', label: 'Spin time', type: 'range', default: 0.9, min: 0.3, max: 3, step: 0.1, unit: 's' },
  { id: 'borderWidth', label: 'Border width', type: 'range', default: 2.5, min: 1, max: 8, step: 0.5, unit: 'px' },
  { id: 'radius', label: 'Corners', type: 'select', default: 'Pill', options: ['Pill', 'Rounded', 'Soft'] },
  { id: 'glow', label: 'Glow', type: 'toggle', default: true },
]

// Conic-gradient colour stops per palette. Each list loops back to its first colour
// so the ring is seamless as it rotates.
const PALETTES: Record<string, string> = {
  Spectrum: '#ff2d55,#ff9500,#ffcc00,#34c759,#00c7be,#0a84ff,#bf5af2,#ff2d55',
  Sunset: '#ff0080,#ff5e3a,#ff9500,#ffcc00,#ff0080',
  Ocean: '#00f5d4,#00bbf9,#0a84ff,#7b61ff,#00f5d4',
  Candy: '#f72585,#b5179e,#7209b7,#4cc9f0,#f72585',
}

const RADII: Record<string, string> = { Pill: '9999px', Rounded: '18px', Soft: '12px' }

const FILLS: Record<string, { fill: string; foreground: string; glass?: boolean }> = {
  Light: { fill: '#ffffff', foreground: '#0f0f10' },
  Dark: { fill: '#0b0b0c', foreground: '#ffffff' },
  Glass: { fill: 'rgba(255,255,255,0.5)', foreground: '#0f0f10', glass: true },
}

// All hover/spin behaviour lives here. `--rainbow-angle` is registered so it can be
// transitioned; the ::before is the blurred glow sharing the same animating angle.
const CSS = `
@property --rainbow-angle {
  syntax: "<angle>";
  inherits: true;
  initial-value: 0deg;
}
.rainbow-button {
  --rainbow-angle: 0deg;
  position: relative;
  display: inline-flex;
  padding: var(--rainbow-border-width, 2.5px);
  border: 0;
  margin: 0;
  border-radius: var(--rainbow-radius, 9999px);
  background: conic-gradient(from var(--rainbow-angle), var(--rainbow-gradient));
  cursor: pointer;
  isolation: isolate;
  -webkit-tap-highlight-color: transparent;
  transition: --rainbow-angle var(--rainbow-spin, 0.9s) cubic-bezier(0.45, 0.05, 0.35, 1);
}
.rainbow-button::before {
  content: "";
  position: absolute;
  inset: -1px;
  z-index: -1;
  border-radius: inherit;
  background: conic-gradient(from var(--rainbow-angle), var(--rainbow-gradient));
  filter: blur(14px);
  opacity: var(--rainbow-glow-rest, 0);
  transition: opacity var(--rainbow-spin, 0.9s) ease;
}
.rainbow-button:hover { --rainbow-angle: 360deg; }
.rainbow-button:hover::before { opacity: var(--rainbow-glow-hover, 0); }
.rainbow-button:focus-visible { outline: 2px solid #0a84ff; outline-offset: 3px; }
.rainbow-button:active .rainbow-button__face { transform: scale(0.97); }
.rainbow-button__face {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border-radius: inherit;
  padding: var(--rainbow-padding, 0.72rem 1.5rem);
  font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
  font-weight: 600;
  font-size: var(--rainbow-font-size, 0.95rem);
  line-height: 1;
  letter-spacing: 0.01em;
  white-space: nowrap;
  background: var(--rainbow-fill, #fff);
  color: var(--rainbow-foreground, #0f0f10);
  transition: transform 0.3s cubic-bezier(0.45, 0.05, 0.35, 1);
}
.rainbow-button--glass .rainbow-button__face {
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
}
.rainbow-button:hover .rainbow-button__face { transform: translateY(-1px); }
@media (prefers-reduced-motion: reduce) {
  .rainbow-button,
  .rainbow-button::before,
  .rainbow-button__face { transition: none; }
  .rainbow-button:hover { --rainbow-angle: 0deg; }
}
`

function RainbowButton({
  label,
  variant = 'Light',
  hero = false,
}: {
  label: string
  variant?: string
  hero?: boolean
}) {
  const v = FILLS[variant] ?? FILLS.Light
  const style: Record<string, string> = {
    '--rainbow-fill': v.fill,
    '--rainbow-foreground': v.foreground,
  }
  if (hero) {
    style['--rainbow-padding'] = '0.95rem 2.1rem'
    style['--rainbow-font-size'] = '1.05rem'
  }
  return (
    <button
      type="button"
      className={'rainbow-button' + (v.glass ? ' rainbow-button--glass' : '')}
      style={style as CSSProperties}
    >
      <span className="rainbow-button__face">{label}</span>
    </button>
  )
}

function App({ config = {} as Record<string, unknown> }) {
  const label = (config.label as string) ?? 'Sign up'
  const palette = (config.palette as string) ?? 'Spectrum'
  const speed = (config.speed as number) ?? 0.9
  const borderWidth = (config.borderWidth as number) ?? 2.5
  const radiusKey = (config.radius as string) ?? 'Pill'
  const glow = (config.glow as boolean) ?? true

  const wrapVars: Record<string, string> = {
    '--rainbow-gradient': PALETTES[palette] ?? PALETTES.Spectrum,
    '--rainbow-spin': `${speed}s`,
    '--rainbow-border-width': `${borderWidth}px`,
    '--rainbow-radius': RADII[radiusKey] ?? RADII.Pill,
    '--rainbow-glow-rest': '0',
    '--rainbow-glow-hover': glow ? '0.6' : '0',
  }

  return (
    <div
      className="flex min-h-screen w-full flex-col items-center justify-center gap-10 bg-neutral-100 px-8 py-16"
      style={wrapVars as CSSProperties}
    >
      <style>{CSS}</style>

      <div className="text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-neutral-400">Rainbow Border Button</p>
        <h1 className="mt-2 text-lg font-semibold text-neutral-900">Hover to spin · leave to rewind</h1>
      </div>

      {/* Hero — the white pill from the reference */}
      <RainbowButton label={label} variant="Light" hero />

      {/* Variant trio */}
      <div className="flex flex-wrap items-center justify-center gap-5">
        <RainbowButton label={label} variant="Light" />
        <RainbowButton label={label} variant="Dark" />
        <RainbowButton label={label} variant="Glass" />
      </div>

      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-neutral-400">Light · Dark · Glass</p>
    </div>
  )
}

const __config = {
  label: 'Sign up',
  palette: 'Spectrum',
  speed: 0.9,
  borderWidth: 2.5,
  radius: 'Pill',
  glow: true,
}

export default function PromotedDesign() {
  return <App config={__config} />
}
