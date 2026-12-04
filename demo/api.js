// The online demo's "server": the same advisor code (server/agent/*), run in the browser.
// AI: Claude, through the artifact runtime's `sample` capability, on the viewer's own Claude account.
// Claude gets the advisor's real system prompt and its 12 tools as page tools; every tool still runs
// ToolStack's deterministic code, and every reply still goes through the same code checks.
// If Claude is unavailable or declined, the built-in rules answer, exactly as on the server.
export * from '../src/lib/api.ts'
import { runAdvisor } from '../server/agent/advisor.js'
import { byId } from '../server/agent/tools.js'

let samplePromise = null
let declined = false
const getSample = () => (samplePromise ??= (globalThis.claude?.use ? globalThis.claude.use('sample').catch(() => null) : Promise.resolve(null)))

async function claudeLoop(sample, { system, messages, tools, exec, asked }) {
  const limits = await sample.limits().catch(() => null)
  if (!limits?.tools || limits.tools.maxCount < tools.length) throw new Error('page tools are not available in this view')
  const pageTools = tools.map(t => ({
    name: t.name, description: t.description.slice(0, 1000), inputSchema: t.parameters,
    execute: async input => {
      if (asked()) return 'The owner has been asked a question. Stop and reply with only the word OK.'
      const result = await exec(t.name, input ?? {})
      if (t.name === 'ask_owner') return 'Question shown to the owner. Stop now and reply with only the word OK.'
      const out = JSON.stringify(result ?? null)
      return out.length > 30000 ? out.slice(0, 30000) + '... (cut)' : out
    },
  }))
  // The sample capability has no system role, so the advisor's instructions are a leading user turn.
  const turns = [{ role: 'user', content: `${system}\n\nUse the tools provided. The conversation follows.` }, ...messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content) }))]
  try {
    const { text } = await sample(turns, { tools: pageTools, modelTier: 'quick' })
    return { text }
  } catch (e) {
    if (e?.code === 'not_granted' || e?.code === 'sampling_disabled' || e?.code === 'tools_unavailable') declined = true
    throw new Error(e?.code === 'not_granted' ? 'Claude was not allowed for this page' : e?.code === 'rate_limited' ? 'Claude is busy or your usage limit was reached' : `Claude could not answer (${e?.code ?? 'error'})`)
  }
}

export async function askAdvisor(body, onEvent) {
  const sample = declined ? null : await Promise.race([getSample(), new Promise(r => setTimeout(() => r(null), 3000))])
  const input = { intent: body.intent, messages: body.messages.slice(-12).map(m => ({ role: m.role, text: m.text })), session: body.session, budget: body.budget ?? null }
  const opts = { onEvent, ...(sample ? { agentLoop: args => claudeLoop(sample, args), modelName: 'Claude (fast model, via this page)' } : { useAI: false }) }
  await new Promise(r => setTimeout(r, 0))
  return runAdvisor(input, opts)
}

export async function approve(toolIds) {
  const ids = [...new Set((Array.isArray(toolIds) ? toolIds : []).map(String))].filter(id => byId.has(id)).slice(0, 6)
  if (!ids.length) throw new Error('Choose at least one tool to approve.')
  return { toolIds: ids, tools: ids.map(id => byId.get(id).name), approvedAt: new Date().toISOString() }
}
