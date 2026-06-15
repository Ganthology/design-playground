import React from 'react'
import { toSandbox } from '../lib/parse'

type Props = {
  code: string
  /** Interactive (editor) vs. static thumbnail (home grid). */
  interactive?: boolean
  /** Logical viewport the design renders into before being scaled to fit. */
  viewport?: { width: number; height: number }
  className?: string
}

function buildDoc(code: string): string {
  const safe = toSandbox(code)
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
<script src="https://unpkg.com/@tailwindcss/browser@4"></script>
<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
<style>html,body{height:100%;margin:0;background:#fff} #root{min-height:100%}
#err{display:none;position:fixed;inset:0;padding:20px;font:13px/1.5 ui-monospace,monospace;color:#b91c1c;background:#fff;white-space:pre-wrap;overflow:auto}</style>
<script>
function showError(e){var el=document.getElementById('err');if(el){el.style.display='block';el.textContent='⚠ '+String((e&&e.stack)||(e&&e.message)||e)}try{parent.postMessage({source:'preview',type:'error',message:String((e&&e.message)||e)},'*')}catch(_){}}
window.addEventListener('error',function(ev){showError(ev.error||ev.message)});
window.addEventListener('unhandledrejection',function(ev){showError(ev.reason)});
</script>
</head>
<body>
<div id="root"></div>
<div id="err"></div>
<script type="text/babel" data-presets="react">
try {
${safe}
  const root = ReactDOM.createRoot(document.getElementById('root'));
  root.render(React.createElement(App));
  try { parent.postMessage({ source: 'preview', type: 'ok' }, '*'); } catch (e) {}
} catch (e) { showError(e); }
</script>
</body>
</html>`
}

export function PreviewFrame({ code, interactive = true, viewport, className }: Props) {
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const [scale, setScale] = React.useState(1)
  const [error, setError] = React.useState<string | null>(null)

  const doc = React.useMemo(() => buildDoc(code), [code])

  // Scale the logical viewport to fill the container (thumbnail mode).
  React.useEffect(() => {
    if (!viewport || !wrapRef.current) return
    const el = wrapRef.current
    const update = () => setScale(el.clientWidth / viewport.width)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [viewport])

  // Listen for errors reported from inside the sandbox.
  React.useEffect(() => {
    setError(null)
    const onMsg = (e: MessageEvent) => {
      if (e.data?.source !== 'preview') return
      if (e.data.type === 'error') setError(e.data.message)
      if (e.data.type === 'ok') setError(null)
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [doc])

  const iframeStyle: React.CSSProperties = viewport
    ? {
        width: viewport.width,
        height: viewport.height,
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        border: 0,
        pointerEvents: interactive ? 'auto' : 'none',
      }
    : { width: '100%', height: '100%', border: 0, display: 'block' }

  return (
    <div ref={wrapRef} className={className} style={{ position: 'relative', overflow: 'hidden', width: '100%', height: '100%' }}>
      <iframe
        key={viewport ? undefined : 'editor'}
        title="preview"
        srcDoc={doc}
        sandbox="allow-scripts"
        style={iframeStyle}
      />
      {error && interactive && (
        <div className="absolute bottom-3 left-3 right-3 rounded-lg border border-red-200 bg-red-50/95 px-3 py-2 font-mono text-xs text-red-700 shadow-sm">
          {error}
        </div>
      )}
    </div>
  )
}
