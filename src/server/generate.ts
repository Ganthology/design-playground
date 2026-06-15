import { createServerFn } from '@tanstack/react-start'
import { parseGeneration } from '../lib/parse'
import type { ChatMessage } from '../lib/types'

export type GenerateInput = {
  prompt: string
  currentCode?: string
  history?: ChatMessage[]
}

export type GenerateResult = {
  code: string
  title?: string
  /** Raw assistant text, stored verbatim in the conversation. */
  assistant: string
  /** True when the key is missing and we returned a templated component. */
  mocked: boolean
}

const SYSTEM_PROMPT = `You are a senior product designer and front-end engineer generating a single self-contained React component that renders in a live preview sandbox.

Reply with ONE short title line (3-6 words, no punctuation) describing the design, then ONE fenced \`\`\`jsx code block containing the component. Nothing else.

Hard rules for the code:
- Define a component named "App": function App() { ... }. You may define helper components above it.
- Do NOT write any import or export statements. React is a global — use hooks as React.useState, React.useEffect, etc. (or const { useState } = React).
- Style ONLY with Tailwind CSS utility classes. No external UI libraries, no CDN links, no network/fetch, no external image URLs. For imagery use inline SVG, gradients, emoji, or solid colour blocks.
- For animation use Tailwind transition/animate classes or a <style> tag with @keyframes inside the component.
- Make the result polished, modern and intentional, and let it fill the artboard sensibly. Default to a clean light aesthetic unless the request says otherwise.
- When asked to change an existing design, modify the provided current code and return the FULL updated component.`

function buildMessages(input: GenerateInput) {
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: SYSTEM_PROMPT },
  ]
  for (const m of input.history ?? []) {
    messages.push({ role: m.role, content: m.content })
  }
  const hasCode = input.currentCode && input.currentCode.trim().length > 0
  const userContent = hasCode
    ? `Here is the current component:\n\n\`\`\`jsx\n${input.currentCode}\n\`\`\`\n\nUpdate it based on this request: ${input.prompt}`
    : input.prompt
  messages.push({ role: 'user', content: userContent })
  return messages
}

/** Deterministic, decent-looking fallback so the whole flow works without a key. */
function mockGeneration(prompt: string): GenerateResult {
  const safe = prompt.replace(/[`<>]/g, '').slice(0, 120)
  const title = (prompt.split(/\s+/).slice(0, 5).join(' ') || 'Untitled design').slice(0, 48)
  const code = `function App() {
  const [hover, setHover] = React.useState(false)
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-8">
      <div
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        className={"max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm transition-all duration-300 " + (hover ? "shadow-xl -translate-y-1" : "")}
      >
        <span className="inline-block rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white">Mock preview</span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">${safe || 'Your design goes here'}</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500">Set OPENAI_API_KEY in .env to generate real components from this prompt. The sandbox, persistence and PR flow all work without it.</p>
        <button className="mt-6 w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700">Primary action</button>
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
      temperature: 0.7,
      messages: buildMessages(data),
    })

    const assistant = completion.choices[0]?.message?.content ?? ''
    const { code, title } = parseGeneration(assistant)
    return { code, title, assistant, mocked: false }
  })
