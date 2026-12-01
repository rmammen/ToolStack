// Recommendation Agent: ranks tools and proposes a stack using the deterministic engine, then has Claude explain it.
// Claude can only call three tools that run existing code. Scores, prices and integrations always come from code;
// the model only writes the explanation, and code checks that explanation before it is used.
import { readFileSync } from 'node:fs'
import { buildStack, problemLabel, resolveRanking } from '../../src/lib/engine.ts'
import { SHARED_RULES, claudeEnabled, createMessage } from '../claude.js'

const catalog = JSON.parse(readFileSync(new URL('../../src/data/tools.json', import.meta.url), 'utf8')).tools
const MAX_WORDS = 120
const MAX_TURNS = 5

// Everything the agent and the page need from the engine for one profile.
export function analyze(profile) {
  const { ranked, spend } = resolveRanking(catalog, profile)
  const effective = profile.budgetKnown === false ? { ...profile, budget: spend.amount } : profile
  const stack = buildStack(ranked, effective)
  return { ranked, spend, stack }
}

const priceText = t => (t.pricing.startingMonthly === null ? 'Not Verified' : t.pricing.display)
const summarizeStack = (stack, profile, spend) => ({
  picks: stack.picks.map(x => ({ problem: problemLabel(x.problem), toolId: x.scored.tool.id, tool: x.scored.tool.name, score: x.scored.score, price: priceText(x.scored.tool), priceVerified: x.scored.tool.pricing.startingMonthly !== null })),
  knownMonthlyCost: stack.knownMonthly,
  toolsWithPriceNotVerified: stack.picks.filter(x => x.scored.tool.pricing.startingMonthly === null).map(x => x.scored.tool.name),
  budget: profile.budgetKnown === false ? `Not given. Recommended spend from listed prices: $${spend.amount} a month` : `$${profile.budget} a month`,
  overBudget: stack.overBudget,
  toolsConnectingToTheirSoftware: stack.softwareLinks,
})

const TOOLS = [
  { name: 'rank_tools', description: "Rank every tool in the ToolStack catalog for this owner's business profile with the deterministic scoring engine (fit 35, price 20, integrations 20, setup 15, reliability 10). Returns the top 8 tools with score, price and the reason for each score part. The profile is supplied by ToolStack; you cannot change it.", input_schema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'build_stack', description: "Build the proposed stack: the best tool for each of the owner's problems, the known monthly cost, which tools have a price that is Not Verified, and which tools connect to the owner's software.", input_schema: { type: 'object', properties: {}, additionalProperties: false } },
  { name: 'get_label', description: "Get a tool's label: pricing, features, integrations, privacy, cancellation terms and risks. Missing facts are null, which means Not Verified.", input_schema: { type: 'object', properties: { toolId: { type: 'string', description: 'A tool id returned by rank_tools or build_stack' } }, required: ['toolId'], additionalProperties: false } },
]

function runTool(name, input, ctx) {
  if (name === 'rank_tools') return ctx.ranked.slice(0, 8).map((s, i) => ({ rank: i + 1, toolId: s.tool.id, tool: s.tool.name, score: s.score, price: priceText(s.tool), breakdown: s.breakdown.map(b => `${b.label} ${b.points}/${b.max}: ${b.reason}`) }))
  if (name === 'build_stack') return summarizeStack(ctx.stack, ctx.profile, ctx.spend)
  if (name === 'get_label') {
    const t = catalog.find(x => x.id === input?.toolId)
    if (!t) return { error: 'Unknown tool id' }
    return { tool: t.name, vendor: t.vendor, category: t.category, price: priceText(t), integrations: t.integrations, features: t.features, privacy: t.privacy.summary ?? 'Not Verified', cancellation: t.cancellation ?? 'Not Verified', risks: t.risks }
  }
  return { error: 'Unknown tool' }
}

const SYSTEM = `You are the Recommendation Agent for ToolStack. Explain a proposed set of AI tools to a small business owner.
Call build_stack first. Call rank_tools or get_label only if you need more detail.
Scores, prices and integrations come only from the tools. Never change, round or add to them.
Write one short paragraph under ${MAX_WORDS} words: which tool covers which problem and why, the known monthly cost, and name every tool whose price is Not Verified.
End with exactly one concrete first step, starting with "First step:".
${SHARED_RULES}`

const words = s => s.trim().split(/\s+/).filter(Boolean).length

// Template explanation, used when Claude is not available or its answer fails the checks.
export function templateExplanation(profile, stack) {
  if (!stack.picks.length) return 'None of the tools in our catalog match the problems in your profile yet. First step: add a tool you are considering on the Add a Tool page.'
  const parts = stack.picks.map(x => `${x.scored.tool.name} for ${problemLabel(x.problem).toLowerCase()} (${x.scored.score} of 100)`)
  const unknown = stack.picks.filter(x => x.scored.tool.pricing.startingMonthly === null).map(x => x.scored.tool.name)
  const first = stack.picks[0].scored.tool
  return `For ${profile.businessName}, we suggest ${parts.join(', ')}. Known starting cost is $${stack.knownMonthly} a month.${unknown.length ? ` Price Not Verified for ${unknown.join(', ')}, so check the vendor before you buy.` : ''} First step: try ${first.name} on a free or month-to-month plan for one task.`
}

// Code-side checks on Claude's explanation. Returns the text to use, or null to fall back to the template.
export function checkExplanation(text, stack) {
  let t = String(text || '').replace(/\s*—\s*/g, ', ').replace(/\s+/g, ' ').trim()
  if (!t || !/First step:/i.test(t)) return { text: null, why: 'it did not end with a first step' }
  // Every tool with an unverified price must be named; add a sentence before the first step if one is missing.
  const missing = stack.picks.filter(x => x.scored.tool.pricing.startingMonthly === null && !t.toLowerCase().includes(x.scored.tool.name.toLowerCase())).map(x => x.scored.tool.name)
  if (missing.length) t = t.replace(/First step:/i, `Price Not Verified for ${missing.join(', ')}. First step:`)
  if (words(t) > MAX_WORDS + 15) return { text: null, why: `it was ${words(t)} words, over the ${MAX_WORDS}-word limit` }
  return { text: t, added: missing }
}

// Returns { result, source, usage, note } for the orchestrator's trace.
export async function recommend(profile) {
  const ctx = { profile, ...analyze(profile) }
  const base = { stack: summarizeStack(ctx.stack, profile, ctx.spend), top: ctx.ranked.slice(0, 8).map(s => ({ toolId: s.tool.id, tool: s.tool.name, score: s.score })) }
  const fallback = note => ({ result: { ...base, explanation: templateExplanation(profile, ctx.stack), toolCalls: [], source: 'fallback' }, source: 'fallback', note })
  if (!claudeEnabled) return fallback('No API key on the server, so the template explanation was used.')

  const usage = { input: 0, output: 0 }, toolCalls = []
  const messages = [{ role: 'user', content: JSON.stringify({ request: 'Explain the proposed AI tool stack for this business.', business: { name: profile.businessName, type: profile.businessType, problems: profile.problems.map(problemLabel), software: profile.software } }) }]
  try {
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const r = await createMessage({ system: SYSTEM, messages, tools: TOOLS, maxTokens: 1200 })
      usage.input += r.usage.input_tokens; usage.output += r.usage.output_tokens
      if (r.stop_reason !== 'tool_use') {
        if (r.stop_reason === 'max_tokens') return { ...fallback('Claude ran out of room, so the template explanation was used.'), usage }
        const checked = checkExplanation(r.content.filter(b => b.type === 'text').map(b => b.text).join(' '), ctx.stack)
        if (!checked.text) return { ...fallback(`Claude's explanation was not used because ${checked.why}.`), usage }
        return { result: { ...base, explanation: checked.text, toolCalls, source: 'claude' }, source: 'claude', usage, ...(checked.added.length ? { note: `Code added the Not Verified price warning for ${checked.added.join(', ')}.` } : {}) }
      }
      messages.push({ role: 'assistant', content: r.content })
      const results = r.content.filter(b => b.type === 'tool_use').map(b => {
        const out = runTool(b.name, b.input, ctx)
        toolCalls.push({ tool: b.name, input: b.input })
        return { type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out) }
      })
      messages.push({ role: 'user', content: results })
    }
    return { ...fallback('Claude used too many tool calls, so the template explanation was used.'), usage }
  } catch (e) {
    return { ...fallback(`Claude failed (${e.message}), so the template explanation was used.`), usage }
  }
}
