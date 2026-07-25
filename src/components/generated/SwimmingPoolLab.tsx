import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'

// Swimming Pool Lab — four self-contained approaches to pool water.
//
// Goal: explore which rendering model feels closest to a real swimming pool
// (tiled floor, caustic light, surface tension, depth colour, interactive ripples).
//
// Variations:
//   1. Caustic Filter  — SVG turbulence + displacement over a ceramic tile floor
//   2. Ripple Field    — classic 2D height-field wave physics on canvas
//   3. Shader Waves    — WebGL fragment shader (summed waves + Fresnel + refraction)
//   4. Layered Depth   — CSS parallax layers (floor / haze / caustics / specular)

/** Sandbox tweak contract — also useful if this design is re-imported into the editor. */
export const controls = [
  {
    id: 'approach',
    label: 'Approach',
    type: 'select',
    default: 'Caustic Filter',
    options: ['Caustic Filter', 'Ripple Field', 'Shader Waves', 'Layered Depth'],
  },
  {
    id: 'palette',
    label: 'Water',
    type: 'select',
    default: 'Lagoon',
    options: ['Lagoon', 'Chlorine', 'Midnight', 'Aegean'],
  },
  { id: 'intensity', label: 'Motion', type: 'range', default: 0.65, min: 0.1, max: 1.2, step: 0.05 },
  { id: 'clarity', label: 'Clarity', type: 'range', default: 0.72, min: 0.25, max: 1, step: 0.05 },
  { id: 'sunAngle', label: 'Sun angle', type: 'range', default: 35, min: 10, max: 70, step: 1, unit: '°' },
  { id: 'interactive', label: 'Pointer ripples', type: 'toggle', default: true },
]

type Approach = 'Caustic Filter' | 'Ripple Field' | 'Shader Waves' | 'Layered Depth'
type PaletteName = 'Lagoon' | 'Chlorine' | 'Midnight' | 'Aegean'

type PoolPalette = {
  shallow: string
  deep: string
  tile: string
  tileLine: string
  coping: string
  foam: string
  sky: string
  specular: string
}

const PALETTES: Record<PaletteName, PoolPalette> = {
  Lagoon: {
    shallow: '#5ec8c0',
    deep: '#0b4f6c',
    tile: '#1a7a8c',
    tileLine: '#0e5566',
    coping: '#d8d2c4',
    foam: 'rgba(236,248,255,0.55)',
    sky: '#c9e7f2',
    specular: 'rgba(255,255,255,0.55)',
  },
  Chlorine: {
    shallow: '#6ed3e0',
    deep: '#0a5f7a',
    tile: '#2090a8',
    tileLine: '#0f6074',
    coping: '#e6e1d6',
    foam: 'rgba(240,252,255,0.6)',
    sky: '#d7eef5',
    specular: 'rgba(255,255,255,0.6)',
  },
  Midnight: {
    shallow: '#3a7ca5',
    deep: '#0b1d2e',
    tile: '#1d4e6e',
    tileLine: '#0f334a',
    coping: '#b8b2a6',
    foam: 'rgba(210,230,245,0.4)',
    sky: '#8aa8b8',
    specular: 'rgba(200,230,255,0.45)',
  },
  Aegean: {
    shallow: '#4eb0c8',
    deep: '#134e6f',
    tile: '#2a7f96',
    tileLine: '#16586c',
    coping: '#ebe4d4',
    foam: 'rgba(245,252,255,0.58)',
    sky: '#d2eaf2',
    specular: 'rgba(255,255,255,0.58)',
  },
}

const APPROACH_COPY: Record<Approach, { title: string; blurb: string }> = {
  'Caustic Filter': {
    title: 'SVG caustic filter',
    blurb: 'Turbulence displaces the tile floor while a moving light field paints caustics — the classic “sun through ripples” look.',
  },
  'Ripple Field': {
    title: 'Height-field ripples',
    blurb: 'A damped wave equation on a grid. Pointer drops energy; neighbours average and propagate — real interactive water physics.',
  },
  'Shader Waves': {
    title: 'WebGL wave shader',
    blurb: 'Fragment shader sums travelling waves, builds normals, Fresnel rim light, and refracts the floor UV by surface slope.',
  },
  'Layered Depth': {
    title: 'Layered CSS depth',
    blurb: 'Perspective stack: tiles, haze, animated caustic mask, and specular sheets. Cheap, readable, surprisingly convincing at a glance.',
  },
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = Number.parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a)
  const [br, bg, bb] = hexToRgb(b)
  const u = Math.min(1, Math.max(0, t))
  const r = Math.round(ar + (br - ar) * u)
  const g = Math.round(ag + (bg - ag) * u)
  const bl = Math.round(ab + (bb - ab) * u)
  return `rgb(${r} ${g} ${bl})`
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// ── Shared pool shell ───────────────────────────────────────────────────────

function PoolShell({
  palette,
  sunAngle,
  children,
  caption,
}: {
  palette: PoolPalette
  sunAngle: number
  children: ReactNode
  caption: string
}) {
  const sunX = 20 + (sunAngle / 70) * 60
  return (
    <div
      className="pool-shell"
      style={
        {
          '--pool-shallow': palette.shallow,
          '--pool-deep': palette.deep,
          '--pool-tile': palette.tile,
          '--pool-tile-line': palette.tileLine,
          '--pool-coping': palette.coping,
          '--pool-foam': palette.foam,
          '--pool-sky': palette.sky,
          '--pool-specular': palette.specular,
          '--pool-sun-x': `${sunX}%`,
        } as CSSProperties
      }
    >
      <div className="pool-sky" aria-hidden="true" />
      <div className="pool-coping">
        <div className="pool-basin">{children}</div>
        <div className="pool-waterline" aria-hidden="true" />
      </div>
      <p className="pool-caption">{caption}</p>
    </div>
  )
}

// ── 1. Caustic Filter (SVG) ─────────────────────────────────────────────────

function CausticFilterPool({
  palette,
  intensity,
  clarity,
  sunAngle,
  interactive,
}: {
  palette: PoolPalette
  intensity: number
  clarity: number
  sunAngle: number
  interactive: boolean
}) {
  const [pointer, setPointer] = useState({ x: 0.55, y: 0.4 })
  const filterId = 'pool-caustic-disp'
  const turbFreq = 0.012 + intensity * 0.018
  const dispScale = 12 + intensity * 28
  const causticOpacity = 0.25 + clarity * 0.45

  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!interactive) return
    const rect = e.currentTarget.getBoundingClientRect()
    setPointer({
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    })
  }

  return (
    <PoolShell palette={palette} sunAngle={sunAngle} caption="Pointer shifts the caustic focus · SVG feTurbulence">
      <div className="pool-surface" onPointerMove={onMove}>
        <svg className="pool-svg-defs" width="0" height="0" aria-hidden="true">
          <filter id={filterId} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency={`${turbFreq} ${turbFreq * 0.85}`}
              numOctaves="3"
              seed="7"
              result="noise"
            >
              <animate
                attributeName="baseFrequency"
                dur={`${6 / Math.max(intensity, 0.2)}s`}
                values={`${turbFreq} ${turbFreq * 0.85};${turbFreq * 1.35} ${turbFreq};${turbFreq} ${turbFreq * 0.85}`}
                repeatCount="indefinite"
              />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale={dispScale} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>

        <div
          className="pool-tiles"
          style={{
            filter: `url(#${filterId})`,
            opacity: 0.35 + clarity * 0.55,
            backgroundImage: `
              linear-gradient(var(--pool-tile-line) 1px, transparent 1px),
              linear-gradient(90deg, var(--pool-tile-line) 1px, transparent 1px),
              linear-gradient(145deg, ${mixHex(palette.tile, palette.shallow, 0.35)}, var(--pool-tile) 55%, ${mixHex(palette.tile, palette.deep, 0.4)})
            `,
            backgroundSize: '28px 28px, 28px 28px, 100% 100%',
          }}
        />

        <div
          className="pool-tint"
          style={{
            background: `linear-gradient(165deg, ${palette.shallow}cc 0%, ${palette.deep}ee 78%)`,
            opacity: 0.55 + (1 - clarity) * 0.3,
          }}
        />

        <div
          className="pool-caustics"
          style={{
            opacity: causticOpacity,
            backgroundPosition: `${pointer.x * 100}% ${pointer.y * 100}%`,
            animationDuration: `${5.5 / Math.max(intensity, 0.15)}s`,
          }}
        />

        <div
          className="pool-specular-sheet"
          style={{
            background: `radial-gradient(42% 28% at ${pointer.x * 100}% ${pointer.y * 70}%, var(--pool-specular), transparent 70%)`,
          }}
        />
        <div className="pool-foam-edge" />
      </div>
    </PoolShell>
  )
}

// ── 2. Ripple Field (height-field physics) ──────────────────────────────────

function RippleFieldPool({
  palette,
  intensity,
  clarity,
  sunAngle,
  interactive,
}: {
  palette: PoolPalette
  intensity: number
  clarity: number
  sunAngle: number
  interactive: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef<{
    w: number
    h: number
    curr: Float32Array
    prev: Float32Array
    reduced: boolean
  } | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    const reduced = prefersReducedMotion()
    const off = document.createElement('canvas')
    const octx = off.getContext('2d')
    if (!octx) return

    let raf = 0
    let running = true

    type SimState = NonNullable<typeof stateRef.current>

    const splash = (s: SimState, cx: number, cy: number, amp: number, radius: number) => {
      for (let y = -radius; y <= radius; y++) {
        for (let x = -radius; x <= radius; x++) {
          const d = Math.hypot(x, y)
          if (d > radius) continue
          const ix = cx + x
          const iy = cy + y
          if (ix <= 0 || iy <= 0 || ix >= s.w - 1 || iy >= s.h - 1) continue
          s.prev[iy * s.w + ix] += amp * (1 - d / radius)
        }
      }
    }

    const resize = () => {
      const parent = canvas.parentElement
      if (!parent) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cssW = parent.clientWidth
      const cssH = parent.clientHeight
      canvas.width = Math.max(2, Math.floor(cssW * dpr))
      canvas.height = Math.max(2, Math.floor(cssH * dpr))
      canvas.style.width = `${cssW}px`
      canvas.style.height = `${cssH}px`

      // Simulation grid (coarser than pixels for speed).
      const w = Math.max(48, Math.floor(cssW / 4))
      const h = Math.max(36, Math.floor(cssH / 4))
      off.width = w
      off.height = h
      stateRef.current = {
        w,
        h,
        curr: new Float32Array(w * h),
        prev: new Float32Array(w * h),
        reduced,
      }

      // Seed a gentle standing disturbance so the pool never looks dead.
      const s = stateRef.current
      for (let i = 0; i < 5; i++) {
        const cx = Math.floor(w * (0.25 + i * 0.12))
        const cy = Math.floor(h * (0.35 + (i % 3) * 0.12))
        splash(s, cx, cy, 0.35 + i * 0.05, 2)
      }
    }

    const paint = (s: SimState) => {
      const { w, h, curr } = s
      const img = octx.createImageData(w, h)
      const data = img.data
      const [sr, sg, sb] = hexToRgb(palette.shallow)
      const [dr, dg, db] = hexToRgb(palette.deep)
      const [tr, tg, tb] = hexToRgb(palette.tile)
      const [lr, lg, lb] = hexToRgb(palette.tileLine)
      const tileScale = 7

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x
          const z = curr[i]
          const nx = x < w - 1 ? curr[i + 1] - z : 0
          const ny = y < h - 1 ? curr[i + w] - z : 0

          // Refract tile UVs by surface slope.
          const u = x + nx * (18 * intensity)
          const v = y + ny * (18 * intensity)
          const tx = Math.abs(Math.floor(u / tileScale))
          const ty = Math.abs(Math.floor(v / tileScale))
          const line = ((u % tileScale) + tileScale) % tileScale < 0.7
            || ((v % tileScale) + tileScale) % tileScale < 0.7
          const depth = Math.min(1, Math.max(0, y / h + z * 0.15))
          const waterR = sr + (dr - sr) * depth
          const waterG = sg + (dg - sg) * depth
          const waterB = sb + (db - sb) * depth

          const tileShade = ((tx + ty) & 1) === 0 ? 1 : 0.88
          let r = tr * tileShade
          let g = tg * tileShade
          let b = tb * tileShade
          if (line) {
            r = lr
            g = lg
            b = lb
          }

          const see = clarity * (0.55 + (1 - depth) * 0.35)
          const highlight = Math.max(0, -nx * 0.6 - ny * 0.9) * 90 * intensity

          const o = i * 4
          data[o] = Math.min(255, waterR * (1 - see) + r * see + highlight)
          data[o + 1] = Math.min(255, waterG * (1 - see) + g * see + highlight)
          data[o + 2] = Math.min(255, waterB * (1 - see) + b * see + highlight * 0.85)
          data[o + 3] = 255
        }
      }

      octx.putImageData(img, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height)
    }

    const step = () => {
      const s = stateRef.current
      if (!s) return
      const { w, h, curr, prev } = s
      const damping = 0.985 - (1.2 - intensity) * 0.02

      if (!s.reduced) {
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const i = y * w + x
            const next =
              (prev[i - 1] + prev[i + 1] + prev[i - w] + prev[i + w]) / 2 - curr[i]
            curr[i] = next * damping
          }
        }
        // Ambient wind chop — tiny random impulses.
        if (Math.random() < 0.08 * intensity) {
          splash(
            s,
            2 + Math.floor(Math.random() * (w - 4)),
            2 + Math.floor(Math.random() * (h - 4)),
            0.08 * intensity,
            1,
          )
        }
        const tmp = s.prev
        s.prev = s.curr
        s.curr = tmp
      }

      paint(s)
    }

    resize()
    const ro = new ResizeObserver(resize)
    if (canvas.parentElement) ro.observe(canvas.parentElement)

    const loop = () => {
      if (!running) return
      step()
      raf = window.requestAnimationFrame(loop)
    }
    raf = window.requestAnimationFrame(loop)

    return () => {
      running = false
      window.cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [palette, intensity, clarity])

  function onPointer(e: ReactPointerEvent<HTMLDivElement>) {
    if (!interactive) return
    const s = stateRef.current
    const canvas = canvasRef.current
    if (!s || !canvas) return
    const rect = canvas.getBoundingClientRect()
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * s.w)
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * s.h)
    const amp = e.type === 'pointerdown' ? 1.4 : 0.35
    for (let oy = -2; oy <= 2; oy++) {
      for (let ox = -2; ox <= 2; ox++) {
        const d = Math.hypot(ox, oy)
        if (d > 2) continue
        const ix = x + ox
        const iy = y + oy
        if (ix <= 0 || iy <= 0 || ix >= s.w - 1 || iy >= s.h - 1) continue
        s.prev[iy * s.w + ix] += amp * (1 - d / 2) * intensity
      }
    }
  }

  return (
    <PoolShell palette={palette} sunAngle={sunAngle} caption="Drag to disturb · height-field wave equation">
      <div
        className="pool-surface pool-surface-canvas"
        onPointerDown={onPointer}
        onPointerMove={(e) => {
          if (e.buttons) onPointer(e)
        }}
      >
        <canvas ref={canvasRef} className="pool-canvas" />
        <div className="pool-foam-edge" />
      </div>
    </PoolShell>
  )
}

// ── 3. Shader Waves (WebGL) ─────────────────────────────────────────────────

const VERT = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const FRAG = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_intensity;
uniform float u_clarity;
uniform float u_sun;
uniform vec3 u_shallow;
uniform vec3 u_deep;
uniform vec3 u_tile;
uniform vec3 u_tileLine;
uniform vec2 u_pointer;
uniform float u_pointerStrength;

float wave(vec2 p, float time, vec2 dir, float freq, float speed, float amp) {
  return sin(dot(p, normalize(dir)) * freq + time * speed) * amp;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  vec2 p = uv * vec2(u_res.x / u_res.y, 1.0);

  float t = u_time * (0.4 + u_intensity);
  float h = 0.0;
  h += wave(p, t, vec2(1.0, 0.25), 8.0, 1.4, 0.035 * u_intensity);
  h += wave(p, t, vec2(0.2, 1.0), 11.0, 1.1, 0.028 * u_intensity);
  h += wave(p, t, vec2(-0.7, 0.7), 16.0, 1.8, 0.018 * u_intensity);
  h += wave(p, t, vec2(0.9, -0.4), 22.0, 2.2, 0.012 * u_intensity);

  // Pointer ripple ring.
  float pd = distance(uv, u_pointer);
  h += sin(pd * 40.0 - t * 6.0) * exp(-pd * 6.0) * 0.05 * u_pointerStrength * u_intensity;

  // Finite-difference normal.
  float e = 0.0025;
  float hx = wave(p + vec2(e, 0.0), t, vec2(1.0, 0.25), 8.0, 1.4, 0.035 * u_intensity)
           + wave(p + vec2(e, 0.0), t, vec2(0.2, 1.0), 11.0, 1.1, 0.028 * u_intensity) - h;
  float hy = wave(p + vec2(0.0, e), t, vec2(1.0, 0.25), 8.0, 1.4, 0.035 * u_intensity)
           + wave(p + vec2(0.0, e), t, vec2(0.2, 1.0), 11.0, 1.1, 0.028 * u_intensity) - h;
  vec3 N = normalize(vec3(-hx * 40.0, -hy * 40.0, 1.0));

  // Refracted floor.
  vec2 floorUv = uv + N.xy * (0.08 + (1.0 - u_clarity) * 0.05);
  float tile = 18.0;
  vec2 gv = floorUv * tile;
  vec2 f = fract(gv);
  float line = step(f.x, 0.06) + step(f.y, 0.06);
  float checker = mod(floor(gv.x) + floor(gv.y), 2.0);
  vec3 tileCol = mix(u_tile, u_tile * 0.88, checker);
  tileCol = mix(tileCol, u_tileLine, clamp(line, 0.0, 1.0));

  float depth = clamp(uv.y * 0.85 + 0.15 - h * 2.0, 0.0, 1.0);
  vec3 water = mix(u_shallow, u_deep, depth);
  // Keep enough floor visible that refraction reads as “pool tiles under water”.
  float see = u_clarity * (0.78 - depth * 0.28);
  vec3 col = mix(water, tileCol, see);

  // Fresnel + sun specular.
  vec3 V = vec3(0.0, 0.2, 1.0);
  float fres = pow(1.0 - max(dot(normalize(V), N), 0.0), 3.0);
  vec3 sunDir = normalize(vec3(cos(u_sun), 0.55, sin(u_sun)));
  float spec = pow(max(dot(N, sunDir), 0.0), 80.0);
  col += vec3(0.75, 0.9, 1.0) * fres * 0.35;
  col += vec3(1.0) * spec * 0.65 * u_intensity;

  // Soft foam near edges.
  float edge = smoothstep(0.0, 0.04, uv.x) * smoothstep(0.0, 0.04, uv.y)
             * smoothstep(0.0, 0.04, 1.0 - uv.x) * smoothstep(0.0, 0.04, 1.0 - uv.y);
  col = mix(vec3(0.9, 0.96, 1.0), col, edge);

  gl_FragColor = vec4(col, 1.0);
}
`

function ShaderWavesPool({
  palette,
  intensity,
  clarity,
  sunAngle,
  interactive,
}: {
  palette: PoolPalette
  intensity: number
  clarity: number
  sunAngle: number
  interactive: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointerRef = useRef({ x: 0.5, y: 0.4, strength: 0.4 })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const gl = canvas.getContext('webgl', {
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    })
    if (!gl) return

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)
      if (!sh) return null
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('[ShaderWaves] compile', gl.getShaderInfoLog(sh))
        gl.deleteShader(sh)
        return null
      }
      return sh
    }

    const vs = compile(gl.VERTEX_SHADER, VERT)
    const fs = compile(gl.FRAGMENT_SHADER, FRAG)
    if (!vs || !fs) return

    const prog = gl.createProgram()
    if (!prog) return
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('[ShaderWaves] link', gl.getProgramInfoLog(prog))
      return
    }
    gl.useProgram(prog)

    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'a_pos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

    const uni = {
      res: gl.getUniformLocation(prog, 'u_res'),
      time: gl.getUniformLocation(prog, 'u_time'),
      intensity: gl.getUniformLocation(prog, 'u_intensity'),
      clarity: gl.getUniformLocation(prog, 'u_clarity'),
      sun: gl.getUniformLocation(prog, 'u_sun'),
      shallow: gl.getUniformLocation(prog, 'u_shallow'),
      deep: gl.getUniformLocation(prog, 'u_deep'),
      tile: gl.getUniformLocation(prog, 'u_tile'),
      tileLine: gl.getUniformLocation(prog, 'u_tileLine'),
      pointer: gl.getUniformLocation(prog, 'u_pointer'),
      pointerStrength: gl.getUniformLocation(prog, 'u_pointerStrength'),
    }

    const toRgb01 = (hex: string): [number, number, number] => {
      const [r, g, b] = hexToRgb(hex)
      return [r / 255, g / 255, b / 255]
    }

    let raf = 0
    let running = true
    const reduced = prefersReducedMotion()
    const t0 = performance.now()

    const resize = () => {
      const parent = canvas.parentElement
      if (!parent) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(2, Math.floor(parent.clientWidth * dpr))
      const h = Math.max(2, Math.floor(parent.clientHeight * dpr))
      canvas.width = w
      canvas.height = h
      canvas.style.width = `${parent.clientWidth}px`
      canvas.style.height = `${parent.clientHeight}px`
      gl.viewport(0, 0, w, h)
    }
    resize()
    const ro = new ResizeObserver(resize)
    if (canvas.parentElement) ro.observe(canvas.parentElement)

    const frame = (now: number) => {
      if (!running) return
      const time = reduced ? 0.8 : (now - t0) / 1000
      const p = pointerRef.current
      p.strength *= 0.985

      gl.uniform2f(uni.res, canvas.width, canvas.height)
      gl.uniform1f(uni.time, time)
      gl.uniform1f(uni.intensity, intensity)
      gl.uniform1f(uni.clarity, clarity)
      gl.uniform1f(uni.sun, (sunAngle * Math.PI) / 180)
      gl.uniform3fv(uni.shallow, toRgb01(palette.shallow))
      gl.uniform3fv(uni.deep, toRgb01(palette.deep))
      gl.uniform3fv(uni.tile, toRgb01(palette.tile))
      gl.uniform3fv(uni.tileLine, toRgb01(palette.tileLine))
      gl.uniform2f(uni.pointer, p.x, 1 - p.y)
      gl.uniform1f(uni.pointerStrength, p.strength)

      gl.drawArrays(gl.TRIANGLES, 0, 3)
      raf = window.requestAnimationFrame(frame)
    }
    raf = window.requestAnimationFrame(frame)

    return () => {
      running = false
      window.cancelAnimationFrame(raf)
      ro.disconnect()
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      gl.deleteBuffer(buf)
    }
  }, [palette, intensity, clarity, sunAngle])

  function onPointer(e: ReactPointerEvent<HTMLDivElement>) {
    if (!interactive) return
    const rect = e.currentTarget.getBoundingClientRect()
    pointerRef.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      strength: e.type === 'pointerdown' ? 1.2 : Math.max(pointerRef.current.strength, 0.55),
    }
  }

  return (
    <PoolShell palette={palette} sunAngle={sunAngle} caption="WebGL Fresnel + refracted tiles · move to ring-ripple">
      <div
        className="pool-surface pool-surface-canvas"
        onPointerDown={onPointer}
        onPointerMove={onPointer}
      >
        <canvas ref={canvasRef} className="pool-canvas" />
        <div className="pool-foam-edge" />
      </div>
    </PoolShell>
  )
}

// ── 4. Layered Depth (CSS) ──────────────────────────────────────────────────

function LayeredDepthPool({
  palette,
  intensity,
  clarity,
  sunAngle,
  interactive,
}: {
  palette: PoolPalette
  intensity: number
  clarity: number
  sunAngle: number
  interactive: boolean
}) {
  const [pointer, setPointer] = useState({ x: 50, y: 40 })

  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!interactive) return
    const rect = e.currentTarget.getBoundingClientRect()
    setPointer({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    })
  }

  const duration = `${7 / Math.max(intensity, 0.15)}s`
  const parallaxX = (pointer.x - 50) * 0.08
  const parallaxY = (pointer.y - 50) * 0.06

  return (
    <PoolShell palette={palette} sunAngle={sunAngle} caption="CSS perspective stack · parallax follows pointer">
      <div
        className="pool-surface pool-layered"
        onPointerMove={onMove}
        style={
          {
            '--layer-dur': duration,
            '--parallax-x': `${parallaxX}px`,
            '--parallax-y': `${parallaxY}px`,
            '--clarity': clarity,
          } as CSSProperties
        }
      >
        <div
          className="layer-floor"
          style={{
            backgroundImage: `
              linear-gradient(var(--pool-tile-line) 1px, transparent 1px),
              linear-gradient(90deg, var(--pool-tile-line) 1px, transparent 1px),
              linear-gradient(160deg, ${mixHex(palette.tile, palette.shallow, 0.25)}, var(--pool-tile))
            `,
            backgroundSize: '32px 32px, 32px 32px, 100% 100%',
            opacity: 0.3 + clarity * 0.55,
          }}
        />
        <div
          className="layer-haze"
          style={{
            background: `linear-gradient(180deg, ${palette.shallow}99 0%, ${palette.deep}dd 100%)`,
          }}
        />
        <div className="layer-caustics" style={{ opacity: 0.2 + clarity * 0.4 }} />
        <div
          className="layer-specular"
          style={{
            background: `radial-gradient(36% 22% at ${pointer.x}% ${pointer.y * 0.7}%, var(--pool-specular), transparent 68%)`,
          }}
        />
        <div className="layer-sheen" />
        <div className="pool-foam-edge" />
      </div>
    </PoolShell>
  )
}

// ── Lab chrome ──────────────────────────────────────────────────────────────

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,450;9..40,600;9..40,700&family=IBM+Plex+Mono:wght@450;550&display=swap');

.pool-lab {
  --ink: #1c2430;
  --muted: #5c6b7a;
  --line: rgba(28, 36, 48, 0.1);
  min-height: 100svh;
  color: var(--ink);
  font-family: 'DM Sans', ui-sans-serif, system-ui, sans-serif;
  background:
    radial-gradient(120% 80% at 10% -10%, #d9eef5 0%, transparent 55%),
    radial-gradient(90% 70% at 100% 0%, #e7f3ea 0%, transparent 45%),
    linear-gradient(180deg, #eef3f6 0%, #e4ebe8 100%);
}

.pool-lab-inner {
  width: min(1120px, calc(100% - 2rem));
  margin: 0 auto;
  padding: 2.5rem 0 3.5rem;
}

.pool-lab-header {
  display: grid;
  gap: 0.65rem;
  margin-bottom: 1.75rem;
}

.pool-lab-kicker {
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--muted);
}

.pool-lab-title {
  margin: 0;
  font-size: clamp(1.8rem, 3.5vw, 2.6rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.1;
}

.pool-lab-sub {
  margin: 0;
  max-width: 46rem;
  color: var(--muted);
  font-size: 1.02rem;
  line-height: 1.55;
}

.pool-lab-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
}

.pool-lab-tab {
  border: 1px solid var(--line);
  background: rgba(255,255,255,0.55);
  color: var(--ink);
  border-radius: 999px;
  padding: 0.45rem 0.9rem;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 160ms ease, border-color 160ms ease, transform 160ms ease;
}

.pool-lab-tab:hover {
  background: rgba(255,255,255,0.9);
}

.pool-lab-tab[aria-pressed="true"] {
  background: var(--ink);
  border-color: var(--ink);
  color: #f4f8fb;
}

.pool-lab-meta {
  display: grid;
  gap: 0.35rem;
  margin-bottom: 1rem;
}

.pool-lab-meta h2 {
  margin: 0;
  font-size: 1.15rem;
  letter-spacing: -0.02em;
}

.pool-lab-meta p {
  margin: 0;
  color: var(--muted);
  line-height: 1.5;
  max-width: 48rem;
}

.pool-shell {
  position: relative;
  border-radius: 28px;
  overflow: hidden;
  isolation: isolate;
  box-shadow:
    0 1px 0 rgba(255,255,255,0.65) inset,
    0 24px 60px rgba(28, 36, 48, 0.12);
  background: linear-gradient(180deg, var(--pool-sky), color-mix(in oklab, var(--pool-sky) 40%, white));
}

.pool-sky {
  position: absolute;
  inset: 0 0 55% 0;
  background:
    radial-gradient(28% 40% at var(--pool-sun-x) 18%, rgba(255,255,255,0.9), transparent 70%),
    linear-gradient(180deg, rgba(255,255,255,0.35), transparent);
  pointer-events: none;
}

.pool-coping {
  position: relative;
  margin: 2.4rem 1.4rem 1.6rem;
  padding: 14px;
  border-radius: 22px;
  background:
    linear-gradient(145deg, color-mix(in oklab, var(--pool-coping) 80%, white), var(--pool-coping));
  box-shadow:
    0 1px 0 rgba(255,255,255,0.5) inset,
    0 10px 24px rgba(28, 36, 48, 0.1);
}

.pool-basin {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  aspect-ratio: 16 / 10;
  background: var(--pool-deep);
}

.pool-waterline {
  position: absolute;
  left: 22px;
  right: 22px;
  top: 18px;
  height: 3px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent);
  pointer-events: none;
}

.pool-caption {
  margin: 0;
  padding: 0 1.5rem 1.15rem;
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: color-mix(in oklab, var(--ink) 70%, var(--muted));
}

.pool-surface {
  position: absolute;
  inset: 0;
  cursor: crosshair;
  touch-action: none;
}

.pool-surface-canvas {
  background: var(--pool-deep);
}

.pool-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.pool-svg-defs {
  position: absolute;
  width: 0;
  height: 0;
}

.pool-tiles,
.pool-tint,
.pool-caustics,
.pool-specular-sheet,
.pool-foam-edge,
.layer-floor,
.layer-haze,
.layer-caustics,
.layer-specular,
.layer-sheen {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.pool-caustics {
  background-image:
    radial-gradient(ellipse 20px 10px at 20% 30%, rgba(255,255,255,0.55), transparent 60%),
    radial-gradient(ellipse 28px 12px at 55% 45%, rgba(255,255,255,0.4), transparent 60%),
    radial-gradient(ellipse 18px 9px at 75% 25%, rgba(255,255,255,0.5), transparent 60%),
    radial-gradient(ellipse 24px 11px at 35% 70%, rgba(255,255,255,0.35), transparent 60%),
    radial-gradient(ellipse 30px 14px at 80% 65%, rgba(255,255,255,0.42), transparent 60%);
  background-size: 140% 140%;
  mix-blend-mode: soft-light;
  animation: pool-caustic-drift linear infinite;
}

.pool-specular-sheet {
  mix-blend-mode: screen;
}

.pool-foam-edge {
  box-shadow:
    inset 0 0 0 1px rgba(255,255,255,0.18),
    inset 0 10px 24px var(--pool-foam),
    inset 0 -18px 36px rgba(0, 40, 60, 0.18);
}

.pool-layered {
  perspective: 900px;
}

.layer-floor {
  transform: translate3d(var(--parallax-x), calc(var(--parallax-y) + 8px), 0) scale(1.08);
  transition: transform 180ms ease-out;
}

.layer-haze {
  opacity: calc(0.75 + (1 - var(--clarity)) * 0.2);
}

.layer-caustics {
  background-image:
    radial-gradient(ellipse 22px 11px at 15% 35%, rgba(255,255,255,0.55), transparent 60%),
    radial-gradient(ellipse 30px 14px at 48% 52%, rgba(255,255,255,0.4), transparent 60%),
    radial-gradient(ellipse 20px 10px at 72% 28%, rgba(255,255,255,0.48), transparent 60%),
    radial-gradient(ellipse 26px 12px at 62% 72%, rgba(255,255,255,0.36), transparent 60%);
  background-size: 160% 160%;
  mix-blend-mode: soft-light;
  animation: pool-caustic-drift var(--layer-dur) linear infinite;
  transform: translate3d(calc(var(--parallax-x) * -0.6), calc(var(--parallax-y) * -0.5), 0);
}

.layer-sheen {
  background:
    linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.14) 48%, transparent 62%);
  background-size: 220% 100%;
  animation: pool-sheen var(--layer-dur) ease-in-out infinite;
  mix-blend-mode: screen;
}

.pool-compare {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
  margin-top: 1.75rem;
}

.pool-compare-card {
  border: 1px solid var(--line);
  background: rgba(255,255,255,0.55);
  border-radius: 16px;
  padding: 0.9rem 1rem;
}

.pool-compare-card h3 {
  margin: 0 0 0.3rem;
  font-size: 0.95rem;
}

.pool-compare-card p {
  margin: 0;
  color: var(--muted);
  font-size: 0.88rem;
  line-height: 1.45;
}

@keyframes pool-caustic-drift {
  0% { background-position: 0% 0%, 10% 20%, 40% 10%, 70% 40%, 20% 70%; }
  50% { background-position: 30% 20%, 40% 50%, 10% 40%, 50% 20%, 60% 40%; }
  100% { background-position: 0% 0%, 10% 20%, 40% 10%, 70% 40%, 20% 70%; }
}

@keyframes pool-sheen {
  0%, 100% { background-position: 0% 0%; }
  50% { background-position: 100% 0%; }
}

@media (max-width: 720px) {
  .pool-lab-inner { width: min(1120px, calc(100% - 1.25rem)); padding-top: 1.5rem; }
  .pool-coping { margin: 1.5rem 0.85rem 1.1rem; padding: 10px; }
  .pool-compare { grid-template-columns: 1fr; }
  .pool-basin { aspect-ratio: 5 / 4; }
}

@media (prefers-reduced-motion: reduce) {
  .pool-caustics,
  .layer-caustics,
  .layer-sheen {
    animation: none;
  }
}
`

function ApproachView(props: {
  approach: Approach
  palette: PoolPalette
  intensity: number
  clarity: number
  sunAngle: number
  interactive: boolean
}) {
  switch (props.approach) {
    case 'Caustic Filter':
      return <CausticFilterPool {...props} />
    case 'Ripple Field':
      return <RippleFieldPool {...props} />
    case 'Shader Waves':
      return <ShaderWavesPool {...props} />
    case 'Layered Depth':
      return <LayeredDepthPool {...props} />
    default: {
      const _exhaustive: never = props.approach
      return _exhaustive
    }
  }
}

function SwimmingPoolLab({
  approach,
  paletteName,
  intensity,
  clarity,
  sunAngle,
  interactive,
}: {
  approach: Approach
  paletteName: PaletteName
  intensity: number
  clarity: number
  sunAngle: number
  interactive: boolean
}) {
  const [active, setActive] = useState<Approach>(approach)
  const palette = PALETTES[paletteName] ?? PALETTES.Lagoon
  const copy = APPROACH_COPY[active]

  useEffect(() => {
    setActive(approach)
  }, [approach])

  const approaches = Object.keys(APPROACH_COPY) as Approach[]

  return (
    <div className="pool-lab">
      <style>{CSS}</style>
      <div className="pool-lab-inner">
        <header className="pool-lab-header">
          <p className="pool-lab-kicker">Material study · water</p>
          <h1 className="pool-lab-title">Swimming pool lab</h1>
          <p className="pool-lab-sub">
            Four rendering approaches for the same pool — tiles, depth colour, caustics, and surface motion —
            so you can compare what reads as “real water” in the browser.
          </p>
        </header>

        <div className="pool-lab-tabs" role="tablist" aria-label="Pool rendering approach">
          {approaches.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              className="pool-lab-tab"
              aria-pressed={active === name}
              onClick={() => setActive(name)}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="pool-lab-meta">
          <h2>{copy.title}</h2>
          <p>{copy.blurb}</p>
        </div>

        <ApproachView
          approach={active}
          palette={palette}
          intensity={intensity}
          clarity={clarity}
          sunAngle={sunAngle}
          interactive={interactive}
        />

        <div className="pool-compare">
          <article className="pool-compare-card">
            <h3>Best interactive feel</h3>
            <p>Ripple Field — energy actually propagates through a height field, so splashes behave like water.</p>
          </article>
          <article className="pool-compare-card">
            <h3>Best still-frame realism</h3>
            <p>Shader Waves — Fresnel rim, sun specular, and refracted tiles sell depth in a single glance.</p>
          </article>
          <article className="pool-compare-card">
            <h3>Best lightweight shimmer</h3>
            <p>Caustic Filter — SVG displacement plus soft-light caustics, no WebGL required.</p>
          </article>
          <article className="pool-compare-card">
            <h3>Best CSS-only fallback</h3>
            <p>Layered Depth — parallax stack that stays sharp on low-power devices and still reads as a pool.</p>
          </article>
        </div>
      </div>
    </div>
  )
}

function App({ config = {} as Record<string, unknown> }) {
  const approach = (config.approach as Approach) ?? 'Caustic Filter'
  const paletteName = (config.palette as PaletteName) ?? 'Lagoon'
  const intensity = (config.intensity as number) ?? 0.65
  const clarity = (config.clarity as number) ?? 0.72
  const sunAngle = (config.sunAngle as number) ?? 35
  const interactive = (config.interactive as boolean) ?? true

  return (
    <SwimmingPoolLab
      approach={approach}
      paletteName={paletteName}
      intensity={intensity}
      clarity={clarity}
      sunAngle={sunAngle}
      interactive={interactive}
    />
  )
}

const __config = {
  approach: 'Caustic Filter',
  palette: 'Lagoon',
  intensity: 0.65,
  clarity: 0.72,
  sunAngle: 35,
  interactive: true,
}

export default function PromotedDesign() {
  return <App config={__config} />
}
