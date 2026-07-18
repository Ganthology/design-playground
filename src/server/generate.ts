import { createServerFn } from '@tanstack/react-start'
import { parseGeneration, stripCodeFences } from '../lib/parse'
import type { ChatMessage } from '../lib/types'

export type GenerateInput = {
  prompt: string
  currentCode?: string
  history?: ChatMessage[]
  /** When true, skip few-shot and focus on fixing the provided code. */
  repair?: boolean
}

export type GenerateResult = {
  code: string
  title?: string
  /** Raw assistant text, stored verbatim in the conversation. */
  assistant: string
  /** True when the key is missing and we returned a templated component. */
  mocked: boolean
}

const FEW_SHOT = `
Example of a strong design (structure only — invent new visuals for each request):

\`\`\`jsx
const controls = [
  { id: 'label', label: 'Button label', type: 'text', default: 'Sign up' },
  { id: 'speed', label: 'Spin time', type: 'range', default: 0.9, min: 0.3, max: 3, step: 0.1, unit: 's' },
  { id: 'glow', label: 'Glow', type: 'toggle', default: true },
]

function App({ config = {} }) {
  const label = config.label ?? 'Sign up'
  const speed = config.speed ?? 0.9
  const glow = config.glow ?? true
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-neutral-100 p-8">
      <button
        type="button"
        className="rounded-full bg-neutral-900 px-8 py-3 text-sm font-medium text-white"
        style={{
          boxShadow: glow ? '0 0 24px rgba(99,102,241,0.45)' : 'none',
          transitionDuration: speed + 's',
        }}
      >
        {label}
      </button>
    </div>
  )
}
\`\`\`
`

const SYSTEM_PROMPT = `You are a senior product designer and front-end engineer generating a single self-contained React component that renders in a live preview sandbox.

Reply with ONE short title line (3-6 words, no punctuation) describing the design, then ONE fenced \`\`\`jsx code block containing the component. Nothing else.

Code rules:
- Define the component: function App({ config = {} }) { ... }. You may define helper components above it.
- Do NOT write any import or export statements. React is a global — use React.useState, React.useEffect, etc.
- Style with Tailwind CSS utility classes. No external UI libraries, no CDN links, no network/fetch, no external image URLs. For imagery use inline SVG, gradients, emoji, or solid colour blocks. For animation use Tailwind classes or a <style> tag with @keyframes.
- Polished, modern and intentional; fill the artboard. Default to a clean light aesthetic unless the request says otherwise.
- When changing an existing design, modify the provided current code and return the FULL updated component.
- Prefer distinctive motion and composition over generic purple gradients or cream/serif landing tropes.

Tweak controls (always include these):
- Above App, define: const controls = [ ... ] — 3 to 6 knobs a designer would actually want for THIS specific design.
- Each entry is { id, label, type, default, ...extras }. Supported types:
  - color    → default: "#rrggbb"
  - gradient → default: { start: "#rrggbb", stop: "#rrggbb", angle: 135 }
  - range    → default: <number>, plus min, max, step, and unit (e.g. "s", "px", "deg")
  - select   → default: "<option>", plus options: ["a", "b", ...]
  - toggle   → default: true | false
  - text     → default: "..."
- App MUST read every value as config.<id> with a fallback EQUAL to that control's default, so it renders correctly with no config — e.g.
    const { start = "#f97316", stop = "#db2777", angle = 135 } = config.grad ?? {}
    const speed = config.speed ?? 2
- Apply the values to REAL styles. Tailwind can't take runtime values, so use inline style for anything a control drives: gradients/colours via style backgrounds, animation timing via style animationDuration / animationTimingFunction or a <style> block, etc.
- Keep the controls list and the in-component fallbacks in sync.
${FEW_SHOT}`

const HISTORY_TURNS = 6

function buildMessages(input: GenerateInput) {
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: SYSTEM_PROMPT },
  ]

  const history = input.history ?? []
  const trimmed = history.slice(-HISTORY_TURNS)
  for (const m of trimmed) {
    const content =
      m.role === 'assistant' ? stripCodeFences(m.content) : m.content
    messages.push({ role: m.role, content })
  }

  const hasCode = input.currentCode && input.currentCode.trim().length > 0
  let userContent: string
  if (input.repair && hasCode) {
    userContent = `Repair this component. Return the FULL fixed component.\n\nCurrent code:\n\n\`\`\`jsx\n${input.currentCode}\n\`\`\`\n\n${input.prompt}`
  } else if (hasCode) {
    userContent = `Here is the current component:\n\n\`\`\`jsx\n${input.currentCode}\n\`\`\`\n\nUpdate it based on this request: ${input.prompt}`
  } else {
    userContent = input.prompt
  }
  messages.push({ role: 'user', content: userContent })
  return messages
}

/** Deterministic, decent-looking fallback so the whole flow works without a key. */
function mockGeneration(prompt: string): GenerateResult {
  const safe = prompt.replace(/[`<>]/g, '').slice(0, 80) || 'Mock preview'
  const title = (prompt.split(/\s+/).slice(0, 5).join(' ') || 'Untitled design').slice(0, 48)
  const code = `const controls = [
  { id: 'grad', label: 'Background gradient', type: 'gradient', default: { start: '#6366f1', stop: '#ec4899', angle: 135 } },
  { id: 'speed', label: 'Float speed', type: 'range', default: 3, min: 0.5, max: 8, step: 0.5, unit: 's' },
  { id: 'easing', label: 'Easing', type: 'select', default: 'ease-in-out', options: ['linear', 'ease-in', 'ease-out', 'ease-in-out'] },
  { id: 'accent', label: 'Orb colour', type: 'color', default: '#ffffff' },
  { id: 'rounded', label: 'Rounded card', type: 'toggle', default: true },
]

function App({ config = {} }) {
  const { start = '#6366f1', stop = '#ec4899', angle = 135 } = config.grad ?? {}
  const speed = config.speed ?? 3
  const easing = config.easing ?? 'ease-in-out'
  const accent = config.accent ?? '#ffffff'
  const rounded = config.rounded ?? true
  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-8"
      style={{ background: \`linear-gradient(\${angle}deg, \${start}, \${stop})\` }}
    >
      <style>{\`@keyframes floaty { 0%,100% { transform: translateY(-10px) } 50% { transform: translateY(10px) } }\`}</style>
      <div className={(rounded ? 'rounded-3xl ' : 'rounded-none ') + 'max-w-md w-full border border-white/25 bg-white/10 p-8 text-center backdrop-blur-md'}>
        <div
          className="mx-auto mb-6 size-16 rounded-full"
          style={{ background: accent, animation: \`floaty \${speed}s \${easing} infinite\` }}
        />
        <h1 className="text-2xl font-semibold text-white">${safe}</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/80">Set OPENAI_API_KEY to generate real designs. Open the Tweak panel (top-right) to adjust the gradient, float speed, easing and more.</p>
      </div>
    </div>
  )
}`
  return { code, title, assistant: `${title}\n\n\`\`\`jsx\n${code}\n\`\`\``, mocked: true }
}

export const generateDesign = createServerFn({ method: 'POST' })
  .validator((data: GenerateInput) => data)
  .handler(async ({ data }): Promise<GenerateResult> => {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) return mockGeneration(data.prompt)

    const { default: OpenAI } = await import('openai')
    const client = new OpenAI({ apiKey })
    const model = process.env.OPENAI_MODEL || 'gpt-4.1'

    const completion = await client.chat.completions.create({
      model,
      temperature: data.repair ? 0.3 : 0.7,
      messages: buildMessages(data),
    })

    const assistant = completion.choices[0]?.message?.content ?? ''
    const { code, title } = parseGeneration(assistant)
    return { code, title, assistant, mocked: false }
  })
