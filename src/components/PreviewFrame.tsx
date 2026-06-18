import React from 'react'
import { toSandbox } from '../lib/parse'
import type { Control, ConfigValues } from '../lib/controls'

type Props = {
  code: string
  /** Current tweak values; merged over the design's control defaults. */
  config?: ConfigValues
  /** Reports the design's declared controls + defaults once it has evaluated. */
  onControls?: (controls: Control[], defaults: ConfigValues) => void
  /** Interactive (editor) vs. static thumbnail (home grid). */
  interactive?: boolean
  /** Logical viewport the design renders into before being scaled to fit. */
  viewport?: { width: number; height: number }
  className?: string
}

function buildDoc(code: string, initialConfig: ConfigValues): string {
  const safe = toSandbox(code)
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
<script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
<script src="https://unpkg.com/@tailwindcss/browser@4"></script>
<script src="https://unpkg.com/@babel/standalone@7/babel.min.js"></script>
<script>
// Force the *classic* JSX runtime (React.createElement against the UMD global).
// Recent @babel/preset-react defaults to the automatic runtime, which injects
// \`import { jsx } from "react/jsx-runtime"\` — illegal in a plain (non-module)
// script, so a fresh browser fetching the latest Babel would throw
// "Cannot use import statement outside a module". Pinning the runtime keeps the
// sandbox working regardless of which Babel version unpkg serves.
// Reference the bundled preset object via Babel.availablePresets — passing the
// string 'react' here makes Babel try to *resolve* it as a module path
// ("Cannot load preset react relative to / in a browser").
Babel.registerPreset('react-classic', {
  presets: [[Babel.availablePresets['react'], { runtime: 'classic' }]],
});
</script>
<style>html,body{height:100%;margin:0;background:#fff} #root{min-height:100%}
#err{display:none;position:fixed;inset:0;padding:20px;font:13px/1.5 ui-monospace,monospace;color:#b91c1c;background:#fff;white-space:pre-wrap;overflow:auto}</style>
<script>
window.__INITIAL_CONFIG = ${JSON.stringify(initialConfig ?? {})};
function showError(e){var el=document.getElementById('err');if(el){el.style.display='block';el.textContent='⚠ '+String((e&&e.stack)||(e&&e.message)||e)}try{parent.postMessage({source:'preview',type:'error',message:String((e&&e.message)||e)},'*')}catch(_){}}
window.addEventListener('error',function(ev){showError(ev.error||ev.message)});
window.addEventListener('unhandledrejection',function(ev){showError(ev.reason)});
</script>
</head>
<body>
<div id="root"></div>
<div id="err"></div>
<script type="text/babel" data-presets="react-classic">
try {
${safe}
  var __controls = (typeof controls !== 'undefined' && Array.isArray(controls)) ? controls : [];
  var __defaults = __controls.reduce(function (a, c) { if (c && c.id != null) a[c.id] = c.default; return a; }, {});
  var __cfg = Object.assign({}, __defaults, window.__INITIAL_CONFIG || {});
  var __root = ReactDOM.createRoot(document.getElementById('root'));
  function __render() { __root.render(React.createElement(App, { config: __cfg })); }
  __render();
  try {
    parent.postMessage({ source: 'preview', type: 'controls', controls: __controls, defaults: __defaults }, '*');
    parent.postMessage({ source: 'preview', type: 'ok' }, '*');
    parent.postMessage({ source: 'preview', type: 'ready' }, '*');
  } catch (e) {}
  window.addEventListener('message', function (ev) {
    var d = ev.data || {};
    if (d.source === 'host' && d.type === 'config') {
      __cfg = Object.assign({}, __defaults, d.config || {});
      __render();
    }
  });
} catch (e) { showError(e); }
</script>
</body>
</html>`
}

export function PreviewFrame({ code, config, onControls, interactive = true, viewport, className }: Props) {
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const iframeRef = React.useRef<HTMLIFrameElement>(null)
  const [scale, setScale] = React.useState(1)
  const [error, setError] = React.useState<string | null>(null)
  const [ready, setReady] = React.useState(false)

  const configRef = React.useRef<ConfigValues>(config ?? {})
  configRef.current = config ?? {}

  // The doc only rebuilds when code changes — config changes go over postMessage
  // so dragging a slider never reloads the iframe.
  const doc = React.useMemo(() => buildDoc(code, configRef.current), [code])

  React.useEffect(() => {
    setReady(false)
  }, [doc])

  React.useEffect(() => {
    if (!viewport || !wrapRef.current) return
    const el = wrapRef.current
    const update = () => setScale(el.clientWidth / viewport.width)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [viewport])

  React.useEffect(() => {
    setError(null)
    const onMsg = (e: MessageEvent) => {
      // Ignore messages from other PreviewFrames (the grid mounts many).
      if (e.source !== iframeRef.current?.contentWindow) return
      const d = e.data
      if (d?.source !== 'preview') return
      if (d.type === 'error') setError(d.message)
      if (d.type === 'ok') setError(null)
      if (d.type === 'ready') setReady(true)
      if (d.type === 'controls') onControls?.(d.controls ?? [], d.defaults ?? {})
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [doc, onControls])

  // Push live config into the sandbox once it is ready and whenever it changes.
  React.useEffect(() => {
    if (!ready) return
    iframeRef.current?.contentWindow?.postMessage(
      { source: 'host', type: 'config', config: config ?? {} },
      '*',
    )
  }, [config, ready])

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
      <iframe ref={iframeRef} title="preview" srcDoc={doc} sandbox="allow-scripts" style={iframeStyle} />
      {error && interactive && (
        <div className="absolute bottom-3 left-3 right-3 rounded-lg border border-red-200 bg-red-50/95 px-3 py-2 font-mono text-xs text-red-700 shadow-sm">
          {error}
        </div>
      )}
    </div>
  )
}
