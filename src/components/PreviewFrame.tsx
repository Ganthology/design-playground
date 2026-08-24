import React from 'react'
import type { Control, ConfigValues } from '../lib/controls'

type Props = {
  code: string
  /** Current tweak values; merged over the design's control defaults. */
  config?: ConfigValues
  /** Reports the design's declared controls + defaults once it has evaluated. */
  onControls?: (controls: Control[], defaults: ConfigValues) => void
  /** Reports sandbox runtime errors (for repair loops). */
  onError?: (message: string) => void
  /** Interactive (editor) vs. static thumbnail (home grid). */
  interactive?: boolean
  /** When false, sandbox pauses rAF/CSS animations via postMessage. */
  live?: boolean
  /** Logical viewport the design renders into before being scaled to fit. */
  viewport?: { width: number; height: number }
  className?: string
}

/** Prevent breaking out of the script tag when embedding compiled JS in HTML. */
function escapeForScript(js: string): string {
  return js.replace(/<\/(script)/gi, '<\\/$1')
}

/**
 * Build the iframe document around *already-compiled* JS (classic React.createElement).
 * No Babel in the iframe — host compiles via esbuild-wasm.
 */
function buildDoc(compiledJs: string, initialConfig: ConfigValues): string {
  const safe = escapeForScript(compiledJs)
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<script src="https://unpkg.com/react@18.3.1/umd/react.production.min.js" crossorigin></script>
<script src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js" crossorigin></script>
<script src="https://unpkg.com/@tailwindcss/browser@4"></script>
<style>html,body{height:100%;margin:0;background:#fff} #root{min-height:100%}
#err{display:none;position:fixed;inset:0;padding:20px;font:13px/1.5 ui-monospace,monospace;color:#b91c1c;background:#fff;white-space:pre-wrap;overflow:auto}
html[data-paused="1"] *,html[data-paused="1"] *::before,html[data-paused="1"] *::after{animation-play-state:paused!important;transition:none!important}</style>
<script>
window.__INITIAL_CONFIG = ${JSON.stringify(initialConfig ?? {})};
window.__PAUSED = false;
window.__rafIds = [];
(function(){
  var _raf = window.requestAnimationFrame.bind(window);
  var _caf = window.cancelAnimationFrame.bind(window);
  window.requestAnimationFrame = function(cb){
    if (window.__PAUSED) return 0;
    var id = _raf(function(t){ if (!window.__PAUSED) cb(t); });
    window.__rafIds.push(id);
    return id;
  };
  window.cancelAnimationFrame = function(id){
    window.__rafIds = window.__rafIds.filter(function(x){ return x !== id; });
    return _caf(id);
  };
})();
function setPaused(p){
  window.__PAUSED = !!p;
  document.documentElement.setAttribute('data-paused', p ? '1' : '0');
  if (p) {
    window.__rafIds.slice().forEach(function(id){ try { cancelAnimationFrame(id); } catch(_){} });
    window.__rafIds = [];
  }
}
function showError(e){var el=document.getElementById('err');if(el){el.style.display='block';el.textContent='⚠ '+String((e&&e.stack)||(e&&e.message)||e)}try{parent.postMessage({source:'preview',type:'error',message:String((e&&e.message)||e)},'*')}catch(_){}}
window.addEventListener('error',function(ev){showError(ev.error||ev.message)});
window.addEventListener('unhandledrejection',function(ev){showError(ev.reason)});
</script>
</head>
<body>
<div id="root"></div>
<div id="err"></div>
<script>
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
    if (d.source !== 'host') return;
    if (d.type === 'config') {
      __cfg = Object.assign({}, __defaults, d.config || {});
      __render();
    }
    if (d.type === 'pause') setPaused(true);
    if (d.type === 'resume') setPaused(false);
  });
} catch (e) { showError(e); }
</script>
</body>
</html>`
}

export function PreviewFrame({
  code,
  config,
  onControls,
  onError,
  interactive = true,
  live = true,
  viewport,
  className,
}: Props) {
  const wrapRef = React.useRef<HTMLDivElement>(null)
  const iframeRef = React.useRef<HTMLIFrameElement>(null)
  const [scale, setScale] = React.useState(1)
  const [error, setError] = React.useState<string | null>(null)
  const [ready, setReady] = React.useState(false)
  const [doc, setDoc] = React.useState<string>('')

  const configRef = React.useRef<ConfigValues>(config ?? {})
  configRef.current = config ?? {}
  const compileGen = React.useRef(0)

  // Host-side compile whenever source changes; iframe only gets finished JS.
  React.useEffect(() => {
    const gen = ++compileGen.current
    setReady(false)
    setError(null)
    let cancelled = false

    void (async () => {
      // Dynamic import: esbuild-wasm must stay out of the Worker / SSR graph.
      const { compileSandbox } = await import('../lib/compileSandbox')
      const result = await compileSandbox(code)
      if (cancelled || gen !== compileGen.current) return
      if (!result.ok) {
        setError(result.error)
        onError?.(result.error)
        setDoc('')
        return
      }
      setDoc(buildDoc(result.js, configRef.current))
    })()

    return () => {
      cancelled = true
    }
  }, [code, onError])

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
    const onMsg = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return
      const d = e.data
      if (d?.source !== 'preview') return
      if (d.type === 'error') {
        setError(d.message)
        onError?.(d.message)
      }
      if (d.type === 'ok') setError(null)
      if (d.type === 'ready') setReady(true)
      if (d.type === 'controls') onControls?.(d.controls ?? [], d.defaults ?? {})
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [doc, onControls, onError])

  React.useEffect(() => {
    if (!ready) return
    iframeRef.current?.contentWindow?.postMessage(
      { source: 'host', type: 'config', config: config ?? {} },
      '*',
    )
  }, [config, ready])

  React.useEffect(() => {
    if (!ready) return
    iframeRef.current?.contentWindow?.postMessage(
      { source: 'host', type: live ? 'resume' : 'pause' },
      '*',
    )
  }, [live, ready])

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
      {doc ? (
        <iframe ref={iframeRef} title="preview" srcDoc={doc} sandbox="allow-scripts" style={iframeStyle} />
      ) : (
        <div className="shimmer size-full" />
      )}
      {error && interactive && (
        <div className="absolute bottom-3 left-3 right-3 rounded-lg border border-red-200 bg-red-50/95 px-3 py-2 font-mono text-xs text-red-700 shadow-sm">
          {error}
        </div>
      )}
    </div>
  )
}
