import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

import { MODEL, aiEnabled, explain } from './ai.js'
import { runApprove, runIntake, runRecommend, runResearch, sanitizeProfile } from './agents/orchestrator.js'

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
// Per-IP limiter for the agent routes: 20 calls per 10 minutes.
const attempts = new Map()
const limited = ip => {
  const now = Date.now(), a = (attempts.get(ip) || []).filter(t => now - t < 600_000)
  a.push(now); attempts.set(ip, a)
  if (attempts.size > 5000) for (const [k, v] of attempts) if (v.every(t => now - t >= 600_000)) attempts.delete(k)
  return a.length > 20
}
// Behind Azure's proxy the client address is the last entry the proxy added to x-forwarded-for.
const clientIp = req => String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean).at(-1)?.replace(/:\d+$/, '') || req.socket.remoteAddress

function templateExplain({ profile, tool, breakdown, score }) {
  const top = [...breakdown].sort((a, b) => b.points / b.max - a.points / a.max)
  return `${tool.name} scores ${score}/100 for ${profile.businessName || 'your business'}. Its strongest area is ${top[0].label.toLowerCase()} (${top[0].reason}). The weakest is ${top.at(-1).label.toLowerCase()} (${top.at(-1).reason}). Start with a free or trial plan, test it on one workflow for two weeks, and confirm pricing and data terms on the vendor's site before committing.`
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const p = url.pathname
  try {
    if (p === '/api/health') return send(res, 200, { ok: true, ai: aiEnabled, provider: 'gemini', model: aiEnabled ? MODEL : null })
    if (p === '/api/tools') return send(res, 200, tools)
    if (p === '/api/explain' && req.method === 'POST') {
      const input = await body(req)
      if (!input.tool || !input.breakdown) return send(res, 400, { error: 'tool and breakdown required' })
      if (aiEnabled) { try { return send(res, 200, { source: 'ai', text: await explain(input) }) } catch (e) { console.error('explain:', e.message) } }
      return send(res, 200, { source: 'template', text: templateExplain(input) })
    }
    // Agent routes: rate limited, each returns { result, trace }.
    if (p.startsWith('/api/agents/')) {
      if (req.method !== 'POST') return send(res, 405, { error: 'Use POST' })
      if (limited(clientIp(req))) return send(res, 429, { error: 'Too many requests. Wait a few minutes and try again.' })
      if (p === '/api/agents/intake') {
        const { text, budget, trace } = await body(req, 20_000)
        const t = typeof text === 'string' ? text.trim() : ''
        if (t.length < 20) return send(res, 400, { error: 'Describe your business in at least a sentence or two.' })
        if (t.length > 5000) return send(res, 400, { error: 'Please keep the description under 5,000 characters.' })
        const b = budget === null || budget === undefined || budget === '' ? null : Number(budget)
        if (b !== null && (!Number.isFinite(b) || b < 0 || b > 100_000)) return send(res, 400, { error: 'Budget must be a number of dollars per month.' })
        return send(res, 200, await runIntake({ text: t, budget: b }, trace))
      }
      if (p === '/api/agents/recommend') {
        const { profile, trace } = await body(req, 50_000)
        const clean = sanitizeProfile(profile)
        if (!clean) return send(res, 400, { error: 'A profile with at least one problem is needed. Describe your business first.' })
        return send(res, 200, await runRecommend(clean, trace))
      }
      if (p === '/api/agents/approve') {
        const { toolIds, edited, trace } = await body(req, 50_000)
        try { return send(res, 200, await runApprove({ toolIds, edited }, trace)) } catch (e) { return send(res, 400, { error: e.message }) }
      }
      if (p === '/api/agents/research') {
        const { url: target, trace } = await body(req, 20_000)
        if (typeof target !== 'string' || !/^https?:\/\/\S+\.\S+/.test(target) || target.length > 2000) return send(res, 400, { error: 'Enter a full web address that starts with https://' })
        // The page fetch keeps the SSRF guard in server/discover.js; fetch errors are reported to the owner.
        try { return send(res, 200, await runResearch(target, trace)) } catch (e) { return send(res, 422, { error: `We could not read that page: ${e.message}` }) }
      }
      return send(res, 404, { error: 'Not found' })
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
server.listen(PORT, () => console.log(`ToolStack API on http://localhost:${PORT} (Gemini ${aiEnabled ? MODEL : 'off, using built-in results'})`))
