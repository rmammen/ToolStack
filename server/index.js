import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { discover } from './discover.js'
import { claudeEnabled, explain } from './claude.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const PORT = Number(process.env.PORT) || 8787
const tools = JSON.parse(await readFile(join(root, 'src/data/tools.json'), 'utf8'))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' }

const send = (res, code, body, headers = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(body)) }
const body = (req, limit = 50_000) => new Promise((ok, fail) => {
  let d = ''
  req.on('data', c => { d += c; if (d.length > limit) { fail(new Error('Request too large')); req.destroy() } })
  req.on('end', () => { try { ok(JSON.parse(d || '{}')) } catch (e) { fail(e) } })
})
// Very small per-IP limiter (20 calls per 10 minutes). Unused until the agent routes are added.
const attempts = new Map()
const limited = ip => { const now = Date.now(), a = (attempts.get(ip) || []).filter(t => now - t < 600_000); a.push(now); attempts.set(ip, a); return a.length > 20 }

function templateExplain({ profile, tool, breakdown, score }) {
  const top = [...breakdown].sort((a, b) => b.points / b.max - a.points / a.max)
  return `${tool.name} scores ${score}/100 for ${profile.businessName || 'your business'}. Its strongest area is ${top[0].label.toLowerCase()} (${top[0].reason}). The weakest is ${top.at(-1).label.toLowerCase()} (${top.at(-1).reason}). Start with a free or trial plan, test it on one workflow for two weeks, and confirm pricing and data terms on the vendor's site before committing.`
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const p = url.pathname
  try {
    if (p === '/api/health') return send(res, 200, { ok: true, claude: claudeEnabled })
    if (p === '/api/tools') return send(res, 200, tools)
    if (p === '/api/explain' && req.method === 'POST') {
      const input = await body(req)
      if (!input.tool || !input.breakdown) return send(res, 400, { error: 'tool and breakdown required' })
      if (claudeEnabled) { try { return send(res, 200, { source: 'claude', text: await explain(input) }) } catch (e) { console.error('explain:', e.message) } }
      return send(res, 200, { source: 'template', text: templateExplain(input) })
    }
    if (p === '/api/discover' && req.method === 'POST') {
      const { url: target } = await body(req)
      try { return send(res, 200, await discover(String(target))) } catch (e) { return send(res, 422, { error: e.message }) }
    }

    if (p.startsWith('/api/')) return send(res, 404, { error: 'Not found' })

    // Static files (production build) with SPA fallback
    const dist = join(root, 'dist')
    const file = normalize(join(dist, p))
    if (!file.startsWith(dist)) return send(res, 403, { error: 'Forbidden' })
    const data = await readFile(extname(file) ? file : join(dist, 'index.html')).catch(() => readFile(join(dist, 'index.html')))
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'text/html' }); res.end(data)
  } catch (e) {
    console.error(e.message); send(res, 500, { error: 'Server error' })
  }
})
server.listen(PORT, () => console.log(`ToolStack API on http://localhost:${PORT} (Claude ${claudeEnabled ? 'enabled' : 'off, using built-in results'})`))
