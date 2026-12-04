import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

import { ai } from './ai.js'
import { runAdvisor } from './agent/advisor.js'
import { byId, catalog } from './agent/tools.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const PORT = Number(process.env.PORT) || 8787
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' }

const send = (res, code, body, headers = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(body)) }
const readBody = (req, limit = 60_000) => new Promise((ok, fail) => {
  let d = ''
  req.on('data', c => { d += c; if (d.length > limit) { fail(new Error('Request too large')); req.destroy() } })
  req.on('end', () => { try { ok(JSON.parse(d || '{}')) } catch (e) { fail(e) } })
})
// Per-IP limiter for the advisor: 30 runs per 10 minutes. Each run can make several model calls, so this caps cost.
const attempts = new Map()
const limited = ip => {
  const now = Date.now(), a = (attempts.get(ip) || []).filter(t => now - t < 600_000)
  a.push(now); attempts.set(ip, a)
  if (attempts.size > 5000) for (const [k, v] of attempts) if (v.every(t => now - t >= 600_000)) attempts.delete(k)
  return a.length > 30
}
// Behind Azure's proxy the client address is the last entry the proxy added to x-forwarded-for.
const clientIp = req => String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean).at(-1)?.replace(/:\d+$/, '') || req.socket.remoteAddress

function validate(input) {
  const intent = String(input.intent ?? 'chat')
  if (!['describe', 'chat', 'research', 'pilot'].includes(intent)) return 'Unknown request.'
  const msgs = Array.isArray(input.messages) ? input.messages : []
  const last = msgs.filter(m => m?.role === 'owner').at(-1)?.text
  if (typeof last !== 'string' || !last.trim()) return 'Type a message first.'
  if (intent === 'describe' && msgs.filter(m => m?.role === 'owner').map(m => m.text).join(' ').trim().length < 15) return 'Tell us a little more about your business: what you do and what takes up your time.'
  if (last.length > 5000) return 'Please keep each message under 5,000 characters.'
  if (input.budget !== null && input.budget !== undefined && input.budget !== '') {
    const b = Number(input.budget)
    if (!Number.isFinite(b) || b < 0 || b > 100_000) return 'Budget must be a number of dollars per month.'
    input.budget = b
  } else input.budget = null
  return null
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const p = url.pathname
  try {
    if (p === '/api/health') return send(res, 200, { ok: true, ai: ai.enabled, provider: ai.enabled ? ai.provider : null, model: ai.model, note: ai.reason })
    if (p === '/api/tools') return send(res, 200, { tools: catalog })

    // The advisor. Streams one JSON object per line: { type: 'status' | 'step' } while it works, then { type: 'done', result }.
    if (p === '/api/advisor') {
      if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
      if (limited(clientIp(req))) return send(res, 429, { error: 'Too many requests. Wait a few minutes and try again.' })
      const input = await readBody(req)
      const bad = validate(input)
      if (bad) return send(res, 400, { error: bad })
      res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store', 'x-accel-buffering': 'no' })
      const write = o => { if (!res.writableEnded) res.write(JSON.stringify(o) + '\n') }
      try {
        const result = await runAdvisor(input, { onEvent: write })
        write({ type: 'done', result })
      } catch (e) {
        console.error('advisor:', e.message)
        write({ type: 'error', error: 'Something went wrong on our side. Please try again.' })
      }
      return res.end()
    }

    // Human checkpoint: the owner approves the stack. Only catalog ids are accepted. This step is the owner's, not the AI's.
    if (p === '/api/approve') {
      if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
      const { toolIds } = await readBody(req)
      const ids = [...new Set((Array.isArray(toolIds) ? toolIds : []).map(String))].filter(id => byId.has(id)).slice(0, 6)
      if (!ids.length) return send(res, 400, { error: 'Choose at least one tool to approve.' })
      return send(res, 200, { approval: { toolIds: ids, tools: ids.map(id => byId.get(id).name), approvedAt: new Date().toISOString() } })
    }

    if (p.startsWith('/api/')) return send(res, 404, { error: 'Not found' })

    // Static files (production build) with SPA fallback
    const dist = join(root, 'dist')
    const file = normalize(join(dist, p))
    if (!file.startsWith(dist)) return send(res, 403, { error: 'Forbidden' })
    const data = await readFile(extname(file) ? file : join(dist, 'index.html')).catch(() => readFile(join(dist, 'index.html')))
    const type = TYPES[extname(file)] || 'text/html'
    res.writeHead(200, { 'content-type': type, ...(p.startsWith('/assets/') ? { 'cache-control': 'public, max-age=31536000, immutable' } : {}) }); res.end(data)
  } catch (e) {
    console.error(e.message)
    if (!res.headersSent) send(res, 500, { error: 'Server error' })
    else res.end()
  }
})
server.listen(PORT, () => console.log(`ToolStack on http://localhost:${PORT} (AI: ${ai.enabled ? `${ai.provider} ${ai.model}` : `off. ${ai.reason}`})`))
