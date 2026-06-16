import { useEffect, useId, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

// Gooey Blob Loader — a loading experience that behaves like living liquid.
//
// While loading, a single gooey blob (metaballs fused through an SVG goo filter)
// breathes at centre and grows with progress. The readout in the middle can be a
// PERCENTAGE, a counting NUMBER, or a sequence of WORDS that morph through blur.
//
// On reaching the threshold the blob doesn't just vanish: four shards bloom from
// the four diagonal corners, expand inward, and fuse back together through the goo
// filter into one full-bleed canvas. That canvas is the *same colour as the blob*,
// so the loading screen literally becomes the next surface — its colour is the next
// background. Revealed content then fades in on top.
//
// Motion is pure CSS (keyframes + an inline SVG filter); there is no animation lib.
// `prefers-reduced-motion` collapses the orbit/fuse choreography into a clean fade.

const controls = [
  { id: 'mode', label: 'Readout', type: 'select', default: 'Percentage', options: ['Percentage', 'Number', 'Words'] },
  { id: 'theme', label: 'Palette', type: 'select', default: 'Plasma', options: ['Plasma', 'Molten', 'Mint', 'Aurora'] },
  { id: 'target', label: 'Count to', type: 'range', default: 2048, min: 100, max: 9999, step: 1 },
  { id: 'duration', label: 'Load time', type: 'range', default: 3.4, min: 1.5, max: 8, step: 0.1, unit: 's' },
  { id: 'gooStrength', label: 'Gooeyness', type: 'range', default: 11, min: 5, max: 18, step: 1 },
]

// Each palette is a dark loading stage + a two-stop blob/canvas fill. The blob's
// fill is reused verbatim for the reveal canvas, so the colour carries through.
const THEMES: Record<string, { stage: string; c1: string; c2: string; glow: string; text: string }> = {
  Plasma: { stage: '#080711', c1: '#7C3AED', c2: '#D946EF', glow: '139,92,246', text: '#F6F3FF' },
  Molten: { stage: '#0C0807', c1: '#FB923C', c2: '#F43F5E', glow: '251,146,60', text: '#FFF4EC' },
  Mint: { stage: '#04130F', c1: '#2DD4BF', c2: '#4ADE80', glow: '45,212,191', text: '#ECFFF7' },
  Aurora: { stage: '#060B16', c1: '#3B82F6', c2: '#22D3EE', glow: '56,130,246', text: '#EFF6FF' },
}

const DEFAULT_WORDS = ['Initialising', 'Gathering pixels', 'Mixing colours', 'Almost there', 'Ready']

// Timing for the corner-fuse choreography. Kept here so the JS timers and the CSS
// keyframe durations stay in lockstep.
const FUSE_MS = 1050

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@400;500;600&display=swap');

.gbl-stage {
  position: relative;
  width: 100%;
  min-height: 100svh;
  overflow: hidden;
  background: var(--gbl-stage);
  color: var(--gbl-text);
  font-family: 'Space Grotesk', ui-sans-serif, system-ui, -apple-system, sans-serif;
  display: grid;
  place-items: center;
  --gbl-fill: radial-gradient(circle at 38% 30%, var(--gbl-c1), var(--gbl-c2));
}

.gbl-defs { position: absolute; width: 0; height: 0; pointer-events: none; }

/* Ambient bloom behind the blob — sits outside the goo filter so it stays soft. */
.gbl-ambient {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(42% 42% at 50% 50%, rgba(var(--gbl-glow), 0.20), transparent 70%);
}

/* ---- Loading blob: a small gooey field of orbiting circles ---- */
.gbl-core-field {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 420px;
  height: 420px;
  display: grid;
  place-items: center;
  transform: translate(-50%, -50%);
  will-change: transform;
}
.gbl-core {
  position: relative;
  width: 0;
  height: 0;
  animation: gbl-breathe 3.6s ease-in-out infinite;
}
.gbl-blob {
  position: absolute;
  left: 50%;
  top: 50%;
  border-radius: 50%;
  background: var(--gbl-fill);
}
.gbl-blob--main { width: 168px; height: 168px; margin: -84px 0 0 -84px; }
.gbl-blob--sat { width: 96px; height: 96px; margin: -48px 0 0 -48px; }
.gbl-blob--a { animation: gbl-orbit-a 3.2s linear infinite; }
.gbl-blob--b { animation: gbl-orbit-b 4.1s linear infinite; }

@keyframes gbl-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }
@keyframes gbl-orbit-a {
  from { transform: rotate(0deg) translateX(42px) rotate(0deg); }
  to   { transform: rotate(360deg) translateX(42px) rotate(-360deg); }
}
@keyframes gbl-orbit-b {
  from { transform: rotate(140deg) translateX(56px) rotate(-140deg); }
  to   { transform: rotate(-220deg) translateX(56px) rotate(220deg); }
}

/* ---- Readout (number / percentage / words) — layered above the blob ---- */
.gbl-readout {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.95rem;
  text-shadow: 0 2px 24px rgba(0, 0, 0, 0.35);
}
.gbl-meter { display: flex; align-items: baseline; }
.gbl-num {
  font-family: 'JetBrains Mono', ui-monospace, 'SFMono-Regular', monospace;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  font-size: clamp(3.2rem, 12vw, 6.4rem);
  line-height: 0.9;
  letter-spacing: -0.03em;
}
.gbl-unit {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-weight: 500;
  font-size: clamp(1.4rem, 5vw, 2.4rem);
  margin-left: 0.12em;
  opacity: 0.85;
}
.gbl-label {
  font-size: 0.72rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.34em;
  opacity: 0.72;
}

/* Words mode — each word morphs in/out through blur. */
.gbl-word-stack {
  position: relative;
  display: grid;
  place-items: center;
  height: 2.8rem;
  min-width: min(78vw, 22rem);
}
.gbl-word {
  position: absolute;
  font-weight: 500;
  font-size: clamp(1.4rem, 5.4vw, 2.3rem);
  letter-spacing: -0.01em;
  white-space: nowrap;
}
.gbl-word--in  { animation: gbl-word-in 0.55s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
.gbl-word--out { animation: gbl-word-out 0.55s cubic-bezier(0.4, 0, 0.6, 1) both; }
@keyframes gbl-word-in  { from { opacity: 0; filter: blur(14px); transform: translateY(9px); } to { opacity: 1; filter: blur(0); transform: none; } }
@keyframes gbl-word-out { from { opacity: 1; filter: blur(0); transform: none; } to { opacity: 0; filter: blur(14px); transform: translateY(-9px); } }

.gbl-line {
  width: 172px;
  height: 2px;
  border-radius: 2px;
  overflow: hidden;
  background: rgba(var(--gbl-glow), 0.22);
}
.gbl-line > span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--gbl-c1);
  transition: width 0.16s linear;
}

/* ---- Corner fuse: four shards bloom from the diagonals and merge ---- */
.gbl-fuse-field {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
}
.gbl-shard {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 40vmax;
  height: 40vmax;
  margin: -20vmax 0 0 -20vmax; /* box centred on the viewport, over the blob */
  border-radius: 50%;
  background: var(--gbl-fill);
  transform: translate(0, 0) scale(0.4); /* starts as the blob, at centre */
  animation-duration: 1s;
  animation-timing-function: cubic-bezier(0.45, 0, 0.2, 1);
  animation-fill-mode: forwards;
}
/* Each shard bursts OUT from the centre toward its diagonal corner, growing as it
   goes — so the blob appears to expand into the four corners and fill the frame. */
.gbl-shard--tl { animation-name: gbl-burst-tl; }
.gbl-shard--tr { animation-name: gbl-burst-tr; }
.gbl-shard--bl { animation-name: gbl-burst-bl; }
.gbl-shard--br { animation-name: gbl-burst-br; }
@keyframes gbl-burst-tl { from { transform: translate(0, 0) scale(0.4); } to { transform: translate(-50vw, -50vh) scale(5); } }
@keyframes gbl-burst-tr { from { transform: translate(0, 0) scale(0.4); } to { transform: translate(50vw, -50vh) scale(5); } }
@keyframes gbl-burst-bl { from { transform: translate(0, 0) scale(0.4); } to { transform: translate(-50vw, 50vh) scale(5); } }
@keyframes gbl-burst-br { from { transform: translate(0, 0) scale(0.4); } to { transform: translate(50vw, 50vh) scale(5); } }

/* ---- Reveal canvas: same fill as the blob, fades in to a crisp full bleed ---- */
.gbl-canvas {
  position: absolute;
  inset: 0;
  z-index: 4;
  background: var(--gbl-fill);
  display: grid;
  place-items: center;
  padding: 2rem;
}
.gbl-canvas--fusing { animation: gbl-canvas-in 1s linear forwards; }
@keyframes gbl-canvas-in { 0%, 55% { opacity: 0; } 100% { opacity: 1; } }
/* Revealed canvas is the replay affordance: it holds until clicked. */
.gbl-canvas--done { cursor: pointer; }
.gbl-canvas--done:focus-visible { outline: 2px solid rgba(255, 255, 255, 0.85); outline-offset: -4px; }

.gbl-content {
  text-align: center;
  color: #fff;
  max-width: 30rem;
  animation: gbl-content-in 0.8s 0.12s both cubic-bezier(0.2, 0.7, 0.2, 1);
}
@keyframes gbl-content-in { from { opacity: 0; transform: translateY(14px); filter: blur(8px); } to { opacity: 1; transform: none; filter: blur(0); } }
.gbl-eyebrow {
  display: inline-block;
  font-size: 0.68rem;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.32em;
  padding: 0.4rem 0.85rem;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.20);
  color: rgba(255, 255, 255, 0.92);
}
.gbl-title {
  margin: 1.1rem 0 0;
  font-size: clamp(2.2rem, 7vw, 3.4rem);
  font-weight: 600;
  letter-spacing: -0.02em;
  text-shadow: 0 2px 30px rgba(0, 0, 0, 0.25);
}
.gbl-sub { margin: 0.7rem 0 0; font-size: 1.02rem; color: rgba(255, 255, 255, 0.82); }
.gbl-replay {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: 1.8rem;
  font-weight: 500;
  font-size: 0.82rem;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.9);
  padding: 0.55rem 1.1rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  background: rgba(255, 255, 255, 0.1);
}

/* ---- Fuse-out of the loading layer ---- */
.gbl-stage--fusing .gbl-readout { animation: gbl-leave 0.5s forwards; }
/* The blob just fades where it sits — the burst shards grow out of the same spot. */
.gbl-stage--fusing .gbl-core-field { animation: gbl-absorb 0.3s forwards; }
@keyframes gbl-leave { to { opacity: 0; filter: blur(16px); transform: scale(1.1); } }
@keyframes gbl-absorb { to { opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  .gbl-core, .gbl-blob--a, .gbl-blob--b { animation: none; }
  .gbl-shard { animation: none; transform: scale(5); }
  .gbl-word--in, .gbl-word--out { animation-duration: 0.001s; }
  .gbl-canvas--fusing { animation: gbl-canvas-in 0.4s linear forwards; }
  .gbl-content { animation-duration: 0.001s; }
  .gbl-stage--fusing .gbl-readout { animation-duration: 0.25s; }
  .gbl-stage--fusing .gbl-core-field { animation: none; opacity: 0; }
}
`

type Phase = 'loading' | 'fusing' | 'revealed'
type Mode = 'Percentage' | 'Number' | 'Words'

function GooeyBlobLoader({
  mode = 'Percentage',
  theme = 'Plasma',
  target = 2048,
  duration = 3.4,
  gooStrength = 11,
  threshold = 100,
  words = DEFAULT_WORDS,
  progress: controlledProgress,
  onReveal,
  onReplay,
  children,
}: {
  mode?: Mode
  theme?: string
  target?: number
  duration?: number
  gooStrength?: number
  threshold?: number
  words?: string[]
  progress?: number
  onReveal?: () => void
  onReplay?: () => void
  children?: ReactNode
}) {
  const palette = THEMES[theme] ?? THEMES.Plasma
  const gooId = 'gbl-goo-' + useId().replace(/:/g, '')

  const [phase, setPhase] = useState<Phase>('loading')
  const [autoProgress, setAutoProgress] = useState(0)
  const isControlled = typeof controlledProgress === 'number'
  const progress = isControlled ? Math.max(0, Math.min(100, controlledProgress!)) : autoProgress

  // Self-driving progress when uncontrolled. Real loaders don't glide — they lurch:
  // bursts of progress, the odd brief stall, then a crawl near the end. So a smooth
  // time-based baseline (guarantees we finish in ~`duration`) is *chased* by the shown
  // value in irregular partial catch-ups, with occasional holds. While held, the
  // baseline keeps climbing, so the next release lands as a satisfying jump.
  useEffect(() => {
    if (isControlled || phase !== 'loading') return
    let raf = 0
    let start: number | null = null
    let shown = 0
    let holdUntil = 0
    const tick = (now: number) => {
      if (start === null) start = now
      const t = Math.min(1, (now - start) / (duration * 1000))
      const baseline = (1 - Math.pow(1 - t, 1.8)) * 100 // eases off toward the end
      if (now >= holdUntil) {
        shown += (baseline - shown) * (0.12 + Math.random() * 0.55) // chunky catch-up
        if (t < 0.9 && Math.random() < 0.03) holdUntil = now + 90 + Math.random() * 320 // brief stall
      }
      if (t >= 1) shown = 100
      setAutoProgress(shown)
      if (t < 1 || shown < 100) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, duration, isControlled])

  // Threshold reached → start the corner fuse.
  useEffect(() => {
    if (phase === 'loading' && progress >= threshold) setPhase('fusing')
  }, [phase, progress, threshold])

  // Fuse finished → reveal.
  useEffect(() => {
    if (phase !== 'fusing') return
    const id = setTimeout(() => {
      setPhase('revealed')
      onReveal?.()
    }, FUSE_MS)
    return () => clearTimeout(id)
  }, [phase, onReveal])

  // The reveal is terminal — it holds on the expanded canvas until the user
  // explicitly replays by clicking (or keying) the canvas. No auto-loop.
  const reset = () => {
    setAutoProgress(0)
    setPhase('loading')
    onReplay?.()
  }

  // Words mode: derive the active word and cross-fade through blur on change.
  const wordIndex = Math.min(words.length - 1, Math.floor((progress / 100) * words.length))
  const activeWord = words[wordIndex] ?? words[0]
  const [wordState, setWordState] = useState({ current: words[0], previous: null as string | null, key: 0 })
  useEffect(() => {
    if (mode !== 'Words') return
    setWordState((s) => (s.current === activeWord ? s : { current: activeWord, previous: s.current, key: s.key + 1 }))
  }, [activeWord, mode])

  const pct = Math.round(progress)
  const count = Math.round((progress / 100) * target)

  const stageVars: Record<string, string> = {
    '--gbl-stage': palette.stage,
    '--gbl-c1': palette.c1,
    '--gbl-c2': palette.c2,
    '--gbl-glow': palette.glow,
    '--gbl-text': palette.text,
  }

  const blobScale = 0.82 + 0.18 * (progress / 100)

  return (
    <div
      className={`gbl-stage${phase === 'fusing' ? ' gbl-stage--fusing' : ''}`}
      style={stageVars as CSSProperties}
    >
      <style>{CSS}</style>

      {/* Goo filter: blur, then sharpen alpha so overlapping blobs fuse with a meniscus.
          Two variants share one matrix: a generous region for the small loading blob,
          and a tight near-viewport region for the full-screen fuse (the stage clips to
          the viewport anyway, so the small region looks identical but rasterises a
          fraction of the pixels — keeps the corner fuse smooth on lower-end devices). */}
      <svg className="gbl-defs" aria-hidden="true">
        <defs>
          <filter id={gooId} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={gooStrength} result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8" />
          </filter>
          <filter id={`${gooId}-fuse`} x="-6%" y="-6%" width="112%" height="112%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={gooStrength} result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8" />
          </filter>
        </defs>
      </svg>

      <div className="gbl-ambient" aria-hidden="true" />

      {phase !== 'revealed' && (
        <>
          <div
            className="gbl-core-field"
            style={{ filter: `url(#${gooId})`, transform: `translate(-50%, -50%) scale(${blobScale})` }}
            aria-hidden="true"
          >
            <div className="gbl-core">
              <span className="gbl-blob gbl-blob--main" />
              <span className="gbl-blob gbl-blob--sat gbl-blob--a" />
              <span className="gbl-blob gbl-blob--sat gbl-blob--b" />
            </div>
          </div>

          <div
            className="gbl-readout"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Loading"
          >
            {mode === 'Percentage' && (
              <>
                <div className="gbl-meter" aria-hidden="true">
                  <span className="gbl-num">{pct}</span>
                  <span className="gbl-unit">%</span>
                </div>
                <span className="gbl-label">Loading</span>
              </>
            )}

            {mode === 'Number' && (
              <>
                <div className="gbl-meter" aria-hidden="true">
                  <span className="gbl-num">{count.toLocaleString('en-GB')}</span>
                </div>
                <span className="gbl-label">of {target.toLocaleString('en-GB')} files</span>
              </>
            )}

            {mode === 'Words' && (
              <>
                <div className="gbl-word-stack" aria-hidden="true">
                  {wordState.previous !== null && (
                    <span key={`out-${wordState.key}`} className="gbl-word gbl-word--out">
                      {wordState.previous}
                    </span>
                  )}
                  <span key={`in-${wordState.key}`} className="gbl-word gbl-word--in">
                    {wordState.current}
                  </span>
                </div>
                <div className="gbl-line" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </div>
              </>
            )}
          </div>
        </>
      )}

      {phase === 'fusing' && (
        <div className="gbl-fuse-field" style={{ filter: `url(#${gooId}-fuse)` }} aria-hidden="true">
          <span className="gbl-shard gbl-shard--tl" />
          <span className="gbl-shard gbl-shard--tr" />
          <span className="gbl-shard gbl-shard--bl" />
          <span className="gbl-shard gbl-shard--br" />
        </div>
      )}

      {phase !== 'loading' && (
        <div
          className={`gbl-canvas${phase === 'fusing' ? ' gbl-canvas--fusing' : ' gbl-canvas--done'}`}
          onClick={phase === 'revealed' ? reset : undefined}
          onKeyDown={
            phase === 'revealed'
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    reset()
                  }
                }
              : undefined
          }
          role={phase === 'revealed' ? 'button' : undefined}
          tabIndex={phase === 'revealed' ? 0 : undefined}
          aria-label={phase === 'revealed' ? 'Replay loader' : undefined}
        >
          {phase === 'revealed' && (children ?? <DefaultRevealedContent />)}
        </div>
      )}
    </div>
  )
}

// Stand-in for whatever "next screen" the loader hands off to.
function DefaultRevealedContent() {
  return (
    <div className="gbl-content">
      <span className="gbl-eyebrow">Done</span>
      <h2 className="gbl-title">You&rsquo;re all set</h2>
      <p className="gbl-sub">The blob expanded into your canvas — its colour is the new background.</p>
      <span className="gbl-replay" aria-hidden="true">↻ Click anywhere to replay</span>
    </div>
  )
}

function App({ config = {} as Record<string, unknown> }) {
  const mode = (config.mode as Mode) ?? 'Percentage'
  const theme = (config.theme as string) ?? 'Plasma'
  const target = (config.target as number) ?? 2048
  const duration = (config.duration as number) ?? 3.4
  const gooStrength = (config.gooStrength as number) ?? 11

  return (
    <GooeyBlobLoader
      mode={mode}
      theme={theme}
      target={target}
      duration={duration}
      gooStrength={gooStrength}
    />
  )
}

const __config = {
  mode: 'Percentage',
  theme: 'Plasma',
  target: 2048,
  duration: 3.4,
  gooStrength: 11,
}

export default function PromotedDesign() {
  return <App config={__config} />
}
