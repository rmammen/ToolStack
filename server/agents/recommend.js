// Recommendation Agent: ranks tools and proposes a stack using the deterministic engine, then has the model explain it.
// The model can only call three tools that run existing code. Scores, prices and integrations always come from code;
// the model only writes the explanation, and code checks that explanation before it is used.
import { readFileSync } from 'node:fs'
import { buildStack, problemLabel, resolveRanking, solvesProblem } from '../../src/lib/engine.ts'
import { AI_TIMEOUT_MS, SHARED_RULES, aiEnabled, generate } from '../ai.js'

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
  // Every owner problem and the stack tool that covers it, so the explanation does not call a covered problem uncovered.
  coverage: profile.problems.map(p => {
    const pick = stack.picks.find(x => solvesProblem(x.scored.tool, p)), out = stack.leftOut.find(x => solvesProblem(x.scored.tool, p))
    return { problem: problemLabel(p), coveredBy: pick ? pick.scored.tool.name : out ? `Not covered: ${out.scored.tool.name} was left out to stay within the budget` : 'No tool in our catalog' }
  }),
  knownMonthlyCost: stack.knownMonthly,
  toolsWithPriceNotVerified: stack.picks.filter(x => x.scored.tool.pricing.startingMonthly === null).map(x => x.scored.tool.name),
  budget: profile.budgetKnown === false ? `Not given. Recommended spend from listed prices: $${spend.amount} a month` : `$${profile.budget} a month`,
  overBudget: stack.overBudget,
  toolsConnectingToTheirSoftware: stack.softwareLinks,
  swappedToStayWithinBudget: stack.swaps.map(x => ({ problem: problemLabel(x.problem), fromToolId: x.from.tool.id, from: x.from.tool.name, fromMonthly: x.from.tool.pricing.startingMonthly, toToolId: x.to.tool.id, to: x.to.tool.name, toMonthly: x.to.tool.pricing.startingMonthly })),
  leftOutToStayWithinBudget: stack.leftOut.map(x => ({ problem: problemLabel(x.problem), toolId: x.scored.tool.id, tool: x.scored.tool.name, score: x.scored.score, price: priceText(x.scored.tool), monthly: x.scored.tool.pricing.startingMonthly })),
})

// Function declarations for Gemini. rank_tools and build_stack take no arguments: the profile is supplied by code.
const TOOLS = [
  { name: 'rank_tools', description: "Rank every tool in the ToolStack catalog for this owner's business profile with the deterministic scoring engine (fit 35, price 20, integrations 20, setup 15, reliability 10). Returns the top 8 tools with score, price and the reason for each score part. The profile is supplied by ToolStack; you cannot change it." },
  { name: 'build_stack', description: "Build the proposed stack: the best tool for each of the owner's problems, the known monthly cost, which tools have a price that is Not Verified, and which tools connect to the owner's software." },
  { name: 'get_label', description: "Get a tool's label: pricing, features, integrations, privacy, cancellation terms and risks. Missing facts are null, which means Not Verified.", parametersJsonSchema: { type: 'object', properties: { toolId: { type: 'string', description: 'A tool id returned by rank_tools or build_stack' } }, required: ['toolId'] } },
]

function runTool(name, args, ctx) {
  if (name === 'rank_tools') return ctx.ranked.slice(0, 8).map((s, i) => ({ rank: i + 1, toolId: s.tool.id, tool: s.tool.name, score: s.score, price: priceText(s.tool), breakdown: s.breakdown.map(b => `${b.label} ${b.points}/${b.max}: ${b.reason}`) }))
  if (name === 'build_stack') return summarizeStack(ctx.stack, ctx.profile, ctx.spend)
  if (name === 'get_label') {
    const t = catalog.find(x => x.id === args?.toolId)
    if (!t) return { error: 'Unknown tool id' }
    return { tool: t.name, vendor: t.vendor, category: t.category, price: priceText(t), integrations: t.integrations, features: t.features, privacy: t.privacy.summary ?? 'Not Verified', cancellation: t.cancellation ?? 'Not Verified', risks: t.risks }
  }
  return { error: 'Unknown tool' }
}

const SYSTEM = `You are the Recommendation Agent for ToolStack. Explain a proposed set of AI tools to a small business owner.
Call build_stack first. Call rank_tools or get_label only if you need more detail.
Scores, prices and integrations come only from the tools. Never change, round or add to them.
Write one short paragraph under ${MAX_WORDS} words: which tool covers which problem (use the coverage list from build_stack) and why, the known monthly cost, and name every tool whose price is Not Verified. If build_stack lists tools swapped or left out to stay within the budget, say what was swapped for what, or which problem is not covered, and why.
End with exactly one concrete first step, starting with "First step:".
${SHARED_RULES}`

const words = s => s.trim().split(/\s+/).filter(Boolean).length

// Template explanation, used when the AI is not available or its answer fails the checks.
export function templateExplanation(profile, stack) {
  if (!stack.picks.length) return 'None of the tools in our catalog match the problems in your profile yet. First step: add a tool you are considering on the Add a Tool page.'
  const parts = stack.picks.map(x => `${x.scored.tool.name} for ${problemLabel(x.problem).toLowerCase()} (${x.scored.score} of 100)`)
  const unknown = stack.picks.filter(x => x.scored.tool.pricing.startingMonthly === null).map(x => x.scored.tool.name)
  const first = stack.picks[0].scored.tool
  const out = stack.leftOut.map(x => `${x.scored.tool.name} for ${problemLabel(x.problem).toLowerCase()}`)
  const swapped = stack.swaps.map(x => `${x.to.tool.name} instead of ${x.from.tool.name} for ${problemLabel(x.problem).toLowerCase()}`)
  return `For ${profile.businessName}, we suggest ${parts.join(', ')}. Known starting cost is $${stack.knownMonthly} a month.${swapped.length ? ` Swapped to stay within your $${profile.budget} budget: ${swapped.join(', ')}.` : ''}${out.length ? ` Left out to stay within your $${profile.budget} budget: ${out.join(', ')}.` : ''}${unknown.length ? ` Price Not Verified for ${unknown.join(', ')}, so check the vendor before you buy.` : ''} First step: try ${first.name} on a free or month-to-month plan for one task.`
}

// Code-side checks on the model's explanation. Returns the text to use, or null to fall back to the template.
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
  if (!aiEnabled) return fallback('No API key on the server, so the template explanation was used.')

  const usage = { input: 0, output: 0 }, toolCalls = []
  const contents = [{ role: 'user', parts: [{ text: JSON.stringify({ request: 'Explain the proposed AI tool stack for this business.', business: { name: profile.businessName, type: profile.businessType, problems: profile.problems.map(problemLabel), software: profile.software } }) }] }]
  // All of this agent's calls share one AI_TIMEOUT_MS budget, so the whole step falls back within about 20 seconds.
  const deadline = Date.now() + AI_TIMEOUT_MS
  try {
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const timeoutMs = deadline - Date.now()
      if (timeoutMs < 2000) return { ...fallback(`The AI ran out of time (${AI_TIMEOUT_MS / 1000} seconds), so the template explanation was used.`), usage }
      const r = await generate({ system: SYSTEM, contents, tools: TOOLS, maxTokens: 1200, timeoutMs })
      usage.input += r.usage.input; usage.output += r.usage.output
      if (!r.functionCalls.length) {
        const checked = checkExplanation(r.text, ctx.stack)
        if (!checked.text) return { ...fallback(`The AI explanation was not used because ${checked.why}.`), usage }
        return { result: { ...base, explanation: checked.text, toolCalls, source: 'ai' }, source: 'ai', usage, ...(checked.added.length ? { note: `Code added the Not Verified price warning for ${checked.added.join(', ')}.` } : {}) }
      }
      contents.push(r.content)
      contents.push({ role: 'user', parts: r.functionCalls.map(c => {
        toolCalls.push({ tool: c.name, input: c.args ?? {} })
        return { functionResponse: { ...(c.id ? { id: c.id } : {}), name: c.name, response: { result: runTool(c.name, c.args, ctx) } } }
      }) })
    }
    return { ...fallback('The AI used too many tool calls, so the template explanation was used.'), usage }
  } catch (e) {
    return { ...fallback(`The AI call failed (${e.message}), so the template explanation was used.`), usage }
  }
}
