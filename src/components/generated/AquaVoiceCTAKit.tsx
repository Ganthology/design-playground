import React from 'react'

// AquaVoice CTA Kit — design language extracted from https://aquavoice.com
// Primary CTA: Sky Signal blue (#67beff) with soft inset highlight + blue glow stack.
// Secondary CTA: Ash / smoke (#efefef) with the same inset rim, no blue glow.
// The same surface language is extended to checkboxes, cards, and inputs.

// Declared for the sandbox tweak-panel contract (same pattern as other kits).
export const controls = [
  { id: 'primaryLabel', label: 'Blue button', type: 'text', default: 'Download for Mac' },
  { id: 'secondaryLabel', label: 'White button', type: 'text', default: 'Write faster with Aqua' },
  {
    id: 'shape',
    label: 'Button shape',
    type: 'select',
    default: 'Pill',
    options: ['Pill', 'Soft'],
  },
  { id: 'checked', label: 'Checkbox checked', type: 'toggle', default: true },
]

const THEME = {
  aqua: '#67beff',
  aquaDeep: '#219af7',
  aquaPale: '#a7dafc',
  cobalt: '#4288ff',
  smoke: '#efefef',
  smokeDeep: '#e3e3e3',
  ink: '#292c3d',
  slate: '#3e4150',
  pewter: '#686a76',
  silver: '#c2c3c8',
  linen: '#e5e8ec',
  fog: '#f2f6fa',
  mist: '#f3f7fa',
  paper: '#fafbfc',
  white: '#ffffff',
  midnight: '#1e1e20',
}

// Live-site shadow-cta — inset gloss + layered cobalt glow.
const SHADOW_BLUE =
  'inset 0 3.5px 5.25px 0 rgba(255,255,255,0.41), 0 1.75px 3.5px 0 rgba(0,0,0,0.03), 0 28px 11.38px 0 rgba(73,146,255,0.03), 0 15.75px 11.38px 0 rgba(73,146,255,0.05), 0 7px 7px 0 rgba(73,146,255,0.07), 0 1.75px 3.5px 0 rgba(73,146,255,0.08)'

// Smoke CTA — same inset rim, no blue bloom.
const SHADOW_WHITE =
  'inset 0 3.5px 5.25px 0 rgba(255,255,255,0.41), 0 1.75px 3.5px 0 rgba(0,0,0,0.03)'

// Card / keycap stack from the Aqua surface system.
const SHADOW_CARD =
  'inset 0 1px 0 0 rgb(255,255,255), 0 0 0 1px rgba(0,0,0,0.06), 0 1px 1px 0.5px rgba(0,0,0,0.04), 0 3px 3px 1.5px rgba(0,0,0,0.03), 0 8px 16px -8px rgba(0,0,0,0.06)'

const SHADOW_SOFT =
  '0 0 0 1px rgba(0,0,0,0.02), 0 1px 1px 0.5px rgba(0,0,0,0.02), 0 3px 3px 1.5px rgba(0,0,0,0.02), 0 12px 24px -12px rgba(0,0,0,0.04)'

type Variant = 'blue' | 'white'
type Shape = 'Pill' | 'Soft'

function radiusFor(shape: Shape) {
  return shape === 'Pill' ? '9999px' : '8px'
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <p
      className="mb-2.5 text-[10px] font-medium uppercase tracking-[0.18em]"
      style={{ color: THEME.pewter }}
    >
      {children}
    </p>
  )
}

function CheckIcon({ color = THEME.white }: { color?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="relative size-3.5 shrink-0" aria-hidden="true">
      <path
        d="M3.5 8.5l3 3 6-7"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function buttonStyle(variant: Variant, hovered: boolean, pressed: boolean): React.CSSProperties {
  if (variant === 'blue') {
    return {
      background: hovered ? THEME.aquaDeep : THEME.aqua,
      color: THEME.white,
      boxShadow: SHADOW_BLUE,
      transform: pressed ? 'translateY(1px) scale(0.985)' : 'translateY(0) scale(1)',
    }
  }
  return {
    background: hovered ? THEME.smokeDeep : THEME.smoke,
    color: THEME.ink,
    boxShadow: SHADOW_WHITE,
    transform: pressed ? 'translateY(1px) scale(0.985)' : 'translateY(0) scale(1)',
  }
}

function CtaButton({
  label,
  variant,
  shape,
  static: isStatic = false,
}: {
  label: string
  variant: Variant
  shape: Shape
  static?: boolean
}) {
  const [hovered, setHovered] = React.useState(false)
  const [pressed, setPressed] = React.useState(false)
  const className =
    'relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden px-6 text-[15px] font-semibold outline-none transition-[background-color,transform,box-shadow] duration-150'
  const style: React.CSSProperties = {
    borderRadius: radiusFor(shape),
    ...buttonStyle(variant, isStatic ? false : hovered, isStatic ? false : pressed),
  }

  if (isStatic) {
    return (
      <span className={className} style={style}>
        <span className="relative z-[1] whitespace-nowrap">{label}</span>
      </span>
    )
  }

  return (
    <button
      type="button"
      className={className}
      style={style}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => {
        setHovered(false)
        setPressed(false)
      }}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onFocus={(e) => {
        e.currentTarget.style.outline = `2px solid ${THEME.cobalt}`
        e.currentTarget.style.outlineOffset = '2px'
      }}
      onBlur={(e) => {
        e.currentTarget.style.outline = 'none'
      }}
    >
      <span className="relative z-[1] whitespace-nowrap">{label}</span>
    </button>
  )
}

function Checkbox({
  label,
  checked,
  onToggle,
  variant,
}: {
  label: string
  checked: boolean
  onToggle: () => void
  variant: Variant
}) {
  const active = checked
  const fill = !active
    ? THEME.white
    : variant === 'blue'
      ? THEME.aqua
      : THEME.smoke
  const shadow = !active ? `inset 0 0 0 1.5px ${THEME.linen}` : variant === 'blue' ? SHADOW_BLUE : SHADOW_WHITE
  const mark = variant === 'blue' ? THEME.white : THEME.ink

  return (
    <button type="button" onClick={onToggle} className="flex items-center gap-2.5 text-left">
      <span
        className="relative grid size-5 place-items-center overflow-hidden rounded-[6px] transition-[background-color,box-shadow,transform] duration-150"
        style={{
          background: fill,
          boxShadow: shadow,
          transform: active ? 'scale(1)' : 'scale(0.98)',
        }}
      >
        {active && <CheckIcon color={mark} />}
      </span>
      <span className="text-sm font-medium" style={{ color: THEME.slate }}>
        {label}
      </span>
    </button>
  )
}

function SurfaceCard({
  variant,
  title,
  body,
  cta,
  shape,
}: {
  variant: Variant
  title: string
  body: string
  cta: string
  shape: Shape
}) {
  const isBlue = variant === 'blue'
  return (
    <div
      className="flex flex-col gap-3 rounded-[16px] p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5"
      style={{
        background: isBlue ? THEME.aqua : THEME.fog,
        color: isBlue ? THEME.white : THEME.ink,
        boxShadow: isBlue ? SHADOW_BLUE : SHADOW_SOFT,
        border: isBlue ? 'none' : `1px solid ${THEME.linen}`,
      }}
    >
      <p
        className="text-[10px] font-medium uppercase tracking-[0.16em]"
        style={{ color: isBlue ? 'rgba(255,255,255,0.78)' : THEME.pewter }}
      >
        {isBlue ? 'Primary card' : 'Secondary card'}
      </p>
      <h3 className="text-[17px] font-semibold leading-snug">{title}</h3>
      <p className="text-[13px] leading-relaxed" style={{ color: isBlue ? 'rgba(255,255,255,0.9)' : THEME.pewter }}>
        {body}
      </p>
      <div className="mt-1">
        <CtaButton label={cta} variant={isBlue ? 'white' : 'blue'} shape={shape} />
      </div>
    </div>
  )
}

function Field({
  label,
  placeholder,
  variant,
}: {
  label: string
  placeholder: string
  variant: Variant
}) {
  const [value, setValue] = React.useState('')
  const [focused, setFocused] = React.useState(false)
  const isBlue = variant === 'blue'

  return (
    <label className="flex w-full flex-col gap-1.5">
      <span className="text-[12px] font-medium" style={{ color: THEME.slate }}>
        {label}
      </span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="h-11 w-full rounded-lg px-3.5 text-[14px] outline-none transition-[box-shadow,background-color,border-color] duration-150"
        style={{
          background: focused && isBlue ? 'rgba(103,190,255,0.08)' : THEME.white,
          color: THEME.ink,
          border: `1px solid ${focused ? THEME.cobalt : THEME.linen}`,
          boxShadow: focused
            ? isBlue
              ? `0 0 0 3px rgba(66,136,255,0.15), ${SHADOW_WHITE}`
              : `0 0 0 3px rgba(41,44,61,0.06), ${SHADOW_WHITE}`
            : SHADOW_WHITE,
        }}
      />
    </label>
  )
}

function App({ config = {} as Record<string, unknown> }) {
  const primaryLabel = (config.primaryLabel as string) ?? 'Download for Mac'
  const secondaryLabel = (config.secondaryLabel as string) ?? 'Write faster with Aqua'
  const shape = ((config.shape as string) ?? 'Pill') as Shape
  const [chkBlue, setChkBlue] = React.useState(Boolean(config.checked ?? true))
  const [chkWhite, setChkWhite] = React.useState(false)

  React.useEffect(() => {
    setChkBlue(Boolean(config.checked ?? true))
  }, [config.checked])

  return (
    <div className="min-h-screen w-full px-8 py-12" style={{ background: THEME.paper, color: THEME.ink }}>
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-10">
          <p className="text-[10px] font-medium uppercase tracking-[0.2em]" style={{ color: THEME.pewter }}>
            AquaVoice CTA Kit
          </p>
          <h1 className="mt-2 text-[28px] font-normal leading-[1.1]" style={{ color: THEME.ink }}>
            Sky Signal blue & ash white CTAs
          </h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed" style={{ color: THEME.pewter }}>
            Extracted from aquavoice.com — soft inset rims, cobalt focus, and the same surface language on
            checkboxes, cards, and inputs.
          </p>
        </header>

        <div className="grid gap-9">
          <section>
            <GroupLabel>Buttons</GroupLabel>
            <div className="flex flex-wrap items-center gap-3">
              <CtaButton label={primaryLabel} variant="blue" shape={shape} />
              <CtaButton label={secondaryLabel} variant="white" shape={shape} />
            </div>
            <p className="mt-3 text-[12px]" style={{ color: THEME.silver }}>
              Blue = #67beff · hover #219af7 · White = #efefef · hover #e3e3e3
            </p>
          </section>

          <section className="grid gap-6 sm:grid-cols-2">
            <div>
              <GroupLabel>Checkboxes</GroupLabel>
              <div
                className="space-y-3 rounded-[16px] p-4"
                style={{ background: THEME.fog, border: `1px solid ${THEME.linen}`, boxShadow: SHADOW_SOFT }}
              >
                <Checkbox
                  label="Email me product updates"
                  checked={chkBlue}
                  onToggle={() => setChkBlue((v) => !v)}
                  variant="blue"
                />
                <Checkbox
                  label="I agree to the terms"
                  checked={chkWhite}
                  onToggle={() => setChkWhite((v) => !v)}
                  variant="white"
                />
              </div>
            </div>
            <div>
              <GroupLabel>Inputs</GroupLabel>
              <div
                className="space-y-3 rounded-[16px] p-4"
                style={{ background: THEME.white, border: `1px solid ${THEME.linen}`, boxShadow: SHADOW_SOFT }}
              >
                <Field label="Work email" placeholder="you@studio.com" variant="blue" />
                <Field label="Team name" placeholder="Aqua Labs" variant="white" />
              </div>
            </div>
          </section>

          <section>
            <GroupLabel>Cards</GroupLabel>
            <div className="grid gap-4 sm:grid-cols-2">
              <SurfaceCard
                variant="blue"
                title="Get started for free"
                body="Hold Space and speak — Aqua turns voice into clear text across every app."
                cta="Start free"
                shape={shape}
              />
              <SurfaceCard
                variant="white"
                title="Built for the way you work"
                body="Custom dictionary, writing style, and 49 languages with a quiet paper-white UI."
                cta="See pricing"
                shape={shape}
              />
            </div>
          </section>

          <section>
            <GroupLabel>Selectable cards</GroupLabel>
            <SelectableCards shape={shape} />
          </section>
        </div>
      </div>
    </div>
  )
}

function SelectableCards({ shape }: { shape: Shape }) {
  const [selected, setSelected] = React.useState<'starter' | 'pro'>('pro')
  const plans = [
    {
      id: 'starter' as const,
      name: 'Starter',
      price: 'Free',
      detail: '1,000 free words · Aqua Engine',
    },
    {
      id: 'pro' as const,
      name: 'Pro',
      price: '$8/mo',
      detail: 'Unlimited words · Avalon model',
    },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {plans.map((plan) => {
        const active = selected === plan.id
        return (
          <div
            key={plan.id}
            role="button"
            tabIndex={0}
            onClick={() => setSelected(plan.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setSelected(plan.id)
              }
            }}
            className="cursor-pointer rounded-[16px] p-4 text-left transition-[transform,box-shadow,background-color,border-color] duration-150"
            style={{
              background: active ? 'rgba(103,190,255,0.1)' : THEME.white,
              border: `1.5px solid ${active ? THEME.aqua : THEME.linen}`,
              boxShadow: active ? SHADOW_CARD : SHADOW_SOFT,
              transform: active ? 'translateY(-1px)' : 'none',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-semibold" style={{ color: THEME.ink }}>
                  {plan.name}
                </p>
                <p className="mt-0.5 text-[13px]" style={{ color: THEME.pewter }}>
                  {plan.detail}
                </p>
              </div>
              <span
                className="rounded-lg px-2.5 py-1 text-[12px] font-semibold"
                style={{
                  background: active ? THEME.aqua : THEME.smoke,
                  color: active ? THEME.white : THEME.ink,
                  boxShadow: active ? SHADOW_BLUE : SHADOW_WHITE,
                }}
              >
                {plan.price}
              </span>
            </div>
            <div className="mt-3">
              <CtaButton
                label={active ? 'Selected' : 'Choose plan'}
                variant={active ? 'blue' : 'white'}
                shape={shape}
                static
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

const __config = {
  primaryLabel: 'Download for Mac',
  secondaryLabel: 'Write faster with Aqua',
  shape: 'Pill',
  checked: true,
}

export default function PromotedDesign() {
  return <App config={__config} />
}
