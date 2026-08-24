import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { cloudflare } from "@cloudflare/vite-plugin";

const esbuildWasmStub = fileURLToPath(
  new URL('./src/lib/esbuild-wasm.stub.ts', import.meta.url),
)

/** Keep the 13 MiB wasm out of the Worker. Preview compiles in the browser. */
function stubEsbuildOnSsr(): Plugin {
  return {
    name: 'stub-esbuild-on-ssr',
    enforce: 'pre',
    resolveId(id) {
      const env = this.environment?.name
      if (!env || env === 'client') return
      const isEsbuild =
        id === 'esbuild-wasm' ||
        id.startsWith('esbuild-wasm/') ||
        id.includes('esbuild.wasm')
      if (isEsbuild) return esbuildWasmStub
    },
  }
}

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    stubEsbuildOnSsr(),
    devtools(),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
    cloudflare({
      viteEnvironment: {
        name: "ssr"
      }
    }),
  ],
})

export default config