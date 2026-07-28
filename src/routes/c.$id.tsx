import React from 'react'
import { Link, createFileRoute, redirect } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowUp,
  Code2,
  ExternalLink,
  GitMerge,
  GitPullRequest,
  Loader2,
  Sliders,
} from 'lucide-react'
import { getCreation, getPromoteEnabled, saveCreation } from '../server/creations'
import { generateDesign } from '../server/generate'
import { promoteCreation } from '../server/promote'
import { PreviewFrame } from '../components/PreviewFrame'
import { CommandRail } from '../components/BottomBar'
import { CodePanel } from '../components/CodePanel'
import { TweakPanel } from '../components/TweakPanel'
import { STARTER_CODE, type ChatMessage, type Creation } from '../lib/types'
import {
  controlDefaults,
  reconcileConfig,
  type Control,
  type ConfigValues,
  type JsonValue,
} from '../lib/controls'

export const Route = createFileRoute('/c/$id')({
  loader: async ({ params }) => {
    const [creation, promoteEnabled] = await Promise.all([
      getCreation({ data: params.id }),
      getPromoteEnabled(),
    ])
    if (!creation) throw redirect({ to: '/' })
    return { creation, promoteEnabled }
  },
  staleTime: 30_000,
  component: Editor,
})

const STATUS_COLOR: Record<Creation['status'], string> = {
  draft: 'var(--color-draft)',
  'pr-open': 'var(--color-open)',
  merged: 'var(--color-merged)',
}

function Editor() {
  const { creation: loaded, promoteEnabled } = Route.useLoaderData()
  const [c, setC] = React.useState<Creation>(loaded)
  const cRef = React.useRef(c)
  cRef.current = c

  const [prompt, setPrompt] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [promoting, setPromoting] = React.useState(false)
  const [showCode, setShowCode] = React.useState(false)
  const [showTweak, setShowTweak] = React.useState(false)
  const [controls, setControls] = React.useState<Control[]>([])
  const [notice, setNotice] = React.useState<string | null>(null)
  /** Live preview config — updated every slider tick without re-rendering chrome. */
  const [previewConfig, setPreviewConfig] = React.useState<ConfigValues>(
    () => (loaded.config as ConfigValues) ?? {},
  )
  const previewConfigRef = React.useRef(previewConfig)
  previewConfigRef.current = previewConfig

  const inputRef = React.useRef<HTMLInputElement>(null)
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const chromeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const repairedFor = React.useRef<string | null>(null)
  const expectRepair = React.useRef(false)

  React.useEffect(() => {
    if (loaded.messages.length === 0) inputRef.current?.focus()
  }, [loaded.messages.length])

  async function persist(next: Creation) {
    try {
      await saveCreation({ data: next })
    } catch (e) {
      setNotice(`Save failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  function patch(partial: Partial<Creation>, save: 'now' | 'debounce' | 'skip' = 'now') {
    const next = { ...cRef.current, ...partial, updatedAt: new Date().toISOString() }
    cRef.current = next
    setC(next)
    if (partial.config) {
      setPreviewConfig((partial.config as ConfigValues) ?? {})
    }
    if (save === 'now') {
      void persist(next)
    } else if (save === 'debounce') {
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => void persist(cRef.current), 500)
    }
  }

  async function send() {
    const p = prompt.trim()
    if (!p || busy) return
    setBusy(true)
    setNotice(null)
    setPrompt('')
    repairedFor.current = null
    expectRepair.current = false
    try {
      const currentCode = cRef.current.code === STARTER_CODE ? undefined : cRef.current.code
      const result = await generateDesign({
        data: { prompt: p, currentCode, history: cRef.current.messages },
      })
      const messages: ChatMessage[] = [
        ...cRef.current.messages,
        { role: 'user', content: p },
        { role: 'assistant', content: result.assistant },
      ]
      expectRepair.current = true
      patch({ code: result.code, messages, title: cRef.current.title || result.title || '' })
      if (result.mocked) setNotice('No OPENAI_API_KEY set — showing a mock component.')
      // Only auto-repair sandbox errors from this generation briefly.
      window.setTimeout(() => {
        expectRepair.current = false
      }, 4000)
    } catch (e) {
      setNotice(`Generation failed: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBusy(false)
    }
  }

  async function promote() {
    if (promoting) return
    setPromoting(true)
    setNotice(null)
    try {
      const res = await promoteCreation({ data: cRef.current.id })
      if (res.ok) {
        const next = {
          ...cRef.current,
          status: 'pr-open' as const,
          prUrl: res.prUrl,
          routePath: res.routePath,
          branch: res.branch,
          updatedAt: new Date().toISOString(),
        }
        cRef.current = next
        setC(next)
        await persist(next)
      } else {
        setNotice(`Couldn't open the PR: ${res.error}`)
      }
    } catch (e) {
      setNotice(`Couldn't open the PR: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setPromoting(false)
    }
  }

  const handleControls = React.useCallback((next: Control[], defaults: ConfigValues) => {
    setControls(next)
    const merged = reconcileConfig(next, defaults, (cRef.current.config as ConfigValues) ?? {})
    previewConfigRef.current = merged
    setPreviewConfig(merged)
    const creation = { ...cRef.current, config: merged, updatedAt: new Date().toISOString() }
    cRef.current = creation
    clearTimeout(chromeTimer.current)
    chromeTimer.current = setTimeout(() => {
      setC({ ...cRef.current })
      void persist(cRef.current)
    }, 400)
  }, [])

  function setControlValue(id: string, value: JsonValue) {
    const merged = { ...previewConfigRef.current, [id]: value }
    previewConfigRef.current = merged
    setPreviewConfig(merged)
    cRef.current = {
      ...cRef.current,
      config: merged,
      updatedAt: new Date().toISOString(),
    }
    // Debounce chrome re-render + disk save; PreviewFrame gets previewConfig immediately.
    clearTimeout(chromeTimer.current)
    chromeTimer.current = setTimeout(() => {
      setC({ ...cRef.current })
      void persist(cRef.current)
    }, 400)
  }

  function resetControls() {
    const defaults = controlDefaults(controls)
    previewConfigRef.current = defaults
    setPreviewConfig(defaults)
    patch({ config: defaults }, 'now')
  }

  const handlePreviewError = React.useCallback(
    async (message: string) => {
      if (!expectRepair.current || busy || repairedFor.current === cRef.current.code) return
      expectRepair.current = false
      repairedFor.current = cRef.current.code
      setBusy(true)
      setNotice('Sandbox error — asking the model to repair…')
      try {
        const result = await generateDesign({
          data: {
            prompt: `The preview sandbox threw this error. Fix the component so it runs cleanly.\n\nError:\n${message}`,
            currentCode: cRef.current.code,
            history: cRef.current.messages,
            repair: true,
          },
        })
        const messages: ChatMessage[] = [
          ...cRef.current.messages,
          {
            role: 'user',
            content: `Repair sandbox error: ${message}`,
          },
          { role: 'assistant', content: result.assistant },
        ]
        patch({ code: result.code, messages })
        setNotice(null)
      } catch (e) {
        setNotice(`Repair failed: ${e instanceof Error ? e.message : String(e)}`)
      } finally {
        setBusy(false)
      }
    },
    [busy],
  )

  return (
    <main className="dot-grid relative h-screen w-full overflow-hidden">
      <div className="fixed left-4 top-4 z-30 flex items-center gap-2">
        <Link
          to="/"
          aria-label="Back to the table"
          className="grid size-9 place-items-center rounded-xl border border-line bg-white/80 text-ink-soft shadow-sm backdrop-blur transition hover:text-ink"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} />
        </Link>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-white/80 px-3 py-1.5 shadow-sm backdrop-blur">
          <span className="size-1.5 shrink-0 rounded-full" style={{ background: STATUS_COLOR[c.status] }} />
          <input
            value={c.title}
            onChange={(e) => patch({ title: e.target.value }, 'debounce')}
            placeholder="untitled"
            aria-label="Title"
            className="w-36 bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-soft/60"
          />
          <span className="label-mono">.jsx</span>
        </div>
      </div>

      <div
        className={`fixed top-4 z-40 flex items-center gap-2 transition-[right] duration-300 ${
          showTweak ? 'right-[336px]' : 'right-4'
        }`}
      >
        <button
          type="button"
          onClick={() => setShowTweak((s) => !s)}
          aria-pressed={showTweak}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium shadow-sm backdrop-blur transition ${
            showTweak ? 'border-ink bg-ink text-white' : 'border-line bg-white/80 text-ink hover:bg-white'
          }`}
        >
          <Sliders className="size-4" strokeWidth={1.75} />
          Tweak
        </button>
        {c.status === 'draft' && promoteEnabled ? (
          <button
            type="button"
            onClick={promote}
            disabled={promoting}
            className="flex items-center gap-1.5 rounded-xl border border-line bg-white/80 px-3 py-2 text-sm font-medium text-ink shadow-sm backdrop-blur transition hover:bg-white disabled:opacity-60"
          >
            {promoting ? <Loader2 className="size-4 animate-spin" /> : <GitPullRequest className="size-4" strokeWidth={1.75} />}
            {promoting ? 'Opening PR…' : 'Create PR'}
          </button>
        ) : c.status !== 'draft' ? (
          <>
            {c.prUrl && (
              <a
                href={c.prUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl border border-line bg-white/80 px-3 py-2 text-sm font-medium text-ink shadow-sm backdrop-blur transition hover:bg-white"
              >
                {c.status === 'merged' ? <GitMerge className="size-4" /> : <GitPullRequest className="size-4" />}
                View PR
                <ExternalLink className="size-3.5 text-ink-soft" />
              </a>
            )}
            {c.routePath && (
              <a
                href={c.routePath}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl border border-line bg-white/80 px-3 py-2 text-sm font-medium text-ink-soft shadow-sm backdrop-blur transition hover:text-ink"
              >
                Live route
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </>
        ) : null}
      </div>

      <div
        className={`absolute inset-0 flex items-center justify-center px-6 pb-28 pt-20 transition-[padding] duration-300 ${
          showTweak ? 'pr-[344px]' : ''
        }`}
      >
        <div className="reg-marks relative h-full max-h-[820px] w-full max-w-5xl">
          <div className="relative size-full overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_60px_rgba(24,24,27,0.10)]">
            <PreviewFrame
              code={c.code}
              interactive
              config={previewConfig}
              onControls={handleControls}
              onError={handlePreviewError}
            />
            {busy && (
              <div className="shimmer absolute inset-0 z-10 grid place-items-center bg-white/70 backdrop-blur-[2px]">
                <div className="flex items-center gap-2 text-ink-soft">
                  <Loader2 className="size-4 animate-spin" />
                  <span className="label-mono">designing…</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showTweak && (
        <TweakPanel
          controls={controls}
          values={previewConfig}
          onChange={setControlValue}
          onReset={resetControls}
          onClose={() => setShowTweak(false)}
        />
      )}

      {showCode && (
        <CodePanel code={c.code} onChange={(code) => patch({ code }, 'debounce')} onClose={() => setShowCode(false)} />
      )}

      {notice && (
        <div className="fixed bottom-24 left-1/2 z-40 max-w-md -translate-x-1/2 rounded-lg border border-line bg-white/95 px-3.5 py-2 text-xs text-ink-soft shadow-md backdrop-blur">
          {notice}
        </div>
      )}

      <CommandRail className="w-[min(680px,calc(100vw-2rem))] pl-2 pr-2">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
          className="flex flex-1 items-center gap-1.5"
        >
          <input
            ref={inputRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={busy}
            placeholder={c.messages.length ? 'Describe a change…' : 'Describe what to design…'}
            className="flex-1 bg-transparent px-3 text-sm text-ink outline-none placeholder:text-ink-soft/70 disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowCode((s) => !s)}
            aria-label="Toggle code"
            aria-pressed={showCode}
            className={`grid size-9 shrink-0 place-items-center rounded-[13px] transition ${
              showCode ? 'bg-ink text-white' : 'text-ink-soft hover:bg-black/5'
            }`}
          >
            <Code2 className="size-4" strokeWidth={1.75} />
          </button>
          <button
            type="submit"
            disabled={busy || !prompt.trim()}
            aria-label="Send"
            className="grid size-9 shrink-0 place-items-center rounded-[13px] bg-accent text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" strokeWidth={2.25} />}
          </button>
        </form>
      </CommandRail>
    </main>
  )
}
