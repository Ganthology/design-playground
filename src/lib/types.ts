import type { JsonValue } from './controls'

export type ChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

export type CreationStatus = 'draft' | 'pr-open' | 'merged'

export type Creation = {
  id: string
  title: string
  /** Stable slot index on the drafting table (home grid). */
  cell: number
  /** Latest component source following the `App` sandbox contract (see generate.ts). */
  code: string
  /** Conversation with the design agent. */
  messages: ChatMessage[]
  /** Resolved values for the design's tweak controls (see lib/controls.ts). */
  config?: Record<string, JsonValue>
  status: CreationStatus
  prUrl?: string
  branch?: string
  /** e.g. src/components/generated/<Name>.tsx */
  filePath?: string
  /** e.g. /showcase/<Name> */
  routePath?: string
  createdAt: string
  updatedAt: string
}

/** Home-grid payload — full creation minus chat history. */
export type CreationSummary = Omit<Creation, 'messages'>

/** The component the model must produce to render in the sandbox. */
export const STARTER_CODE = `function App() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-neutral-50 p-8">
      <div className="text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-neutral-400 mb-3">Empty artboard</p>
        <h1 className="text-2xl font-medium text-neutral-800">Describe something to design</h1>
        <p className="mt-2 text-sm text-neutral-500">Use the command rail below to talk to the agent.</p>
      </div>
    </div>
  )
}`
