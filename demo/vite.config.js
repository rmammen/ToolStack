// Online demo build: the whole app plus the advisor, in one static page. npm run build:demo
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const here = p => fileURLToPath(new URL(p, import.meta.url))
const swap = {
  name: 'toolstack-demo-swap', enforce: 'pre',
  async resolveId(source, importer, options) {
    if (source === 'node:fs' || source === 'fs') return here('./shims/fs.js')
    const r = await this.resolve(source, importer, { ...options, skipSelf: true })
    if (!r) return null
    if (r.id.endsWith('/src/lib/api.ts') && !importer?.endsWith('/demo/api.js')) return here('./api.js')
    if (r.id.endsWith('/server/ai.js')) return here('./shims/ai.js')
    if (r.id.endsWith('/server/discover.js')) return here('./shims/discover.js')
    return null
  },
}
export default defineConfig({
  root: here('..'), base: './',
  plugins: [swap, react(), tailwindcss()],
  define: { 'import.meta.env.VITE_DEMO': '"1"' },
  build: { outDir: here('../dist-demo'), emptyOutDir: true },
})
