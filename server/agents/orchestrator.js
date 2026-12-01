// Orchestrator: plain code, not an LLM. Runs agents in order, passes each output to the next step,
// and records every step in a trace that the UI shows in the "How ToolStack decided" panel.
// The trace lives only in memory for the length of a request and is returned to the browser; nothing is stored on the server.
import { readFileSync } from 'node:fs'
import { intake } from './intake.js'
import { recommend } from './recommend.js'
import { research } from './research.js'

const catalogTools = JSON.parse(readFileSync(new URL('../../src/data/tools.json', import.meta.url), 'utf8')).tools

const clip = (s, n = 160) => (s.length > n ? s.slice(0, n - 3) + '...' : s)

// Runs one agent and appends a trace step: agent, input summary, output, source, tokens and time.
export async function runStep(trace, agent, inputSummary, fn) {
  const started = Date.now()
  const { result, source, usage = null, note } = await fn()
  trace.push({ step: trace.length + 1, agent, inputSummary: clip(inputSummary), output: result, source, tokens: usage, ms: Date.now() - started, at: new Date().toISOString(), ...(note ? { note } : {}) })
  return result
}

// Keeps a trace sent back by the browser only if it has the expected shape, so later steps can append to it.
export function continueTrace(prev) {
  if (!Array.isArray(prev)) return []
  return prev.slice(0, 20).filter(s => s && typeof s.agent === 'string' && typeof s.step === 'number')
}

export async function runIntake({ text, budget }, prevTrace) {
  const trace = continueTrace(prevTrace)
  const summary = `${text.length} characters of business description; budget ${budget === null ? 'not given' : `$${budget} per month`}`
  const result = await runStep(trace, 'Intake Agent', summary, () => intake({ text, budget }))
  return { result, trace }
}

// Separate pipeline: vendor URL -> Research Agent -> draft label the owner must confirm.
export async function runResearch(url, prevTrace) {
  const trace = continueTrace(prevTrace)
  const result = await runStep(trace, 'Research Agent', `Vendor page ${new URL(url).hostname}`, () => research(url))
  return { result, trace }
}

// Profiles come back from the browser, so keep only the expected fields and sizes.
export function sanitizeProfile(p) {
  if (!p || typeof p !== 'object') return null
  const str = (s, n) => String(s ?? '').trim().slice(0, n)
  const list = (a, n, len) => (Array.isArray(a) ? [...new Set(a.map(x => str(x, len)).filter(Boolean))].slice(0, n) : [])
  const budget = Number(p.budget)
  const problems = list(p.problems, 8, 60)
  if (!problems.length) return null
  return {
    businessName: str(p.businessName, 80) || 'your business', businessType: str(p.businessType, 60), problems, software: list(p.software, 12, 40),
    budget: Number.isFinite(budget) && budget >= 0 ? Math.min(budget, 100_000) : 0, budgetKnown: p.budgetKnown !== false,
    employees: Number.isInteger(p.employees) && p.employees > 0 ? Math.min(p.employees, 500) : 1,
  }
}

export async function runRecommend(profile, prevTrace) {
  const trace = continueTrace(prevTrace)
  const summary = `Profile for ${profile.businessName}: ${profile.problems.length} problems, ${profile.software.length} current tools, budget ${profile.budgetKnown ? `$${profile.budget}` : 'unknown'}`
  const result = await runStep(trace, 'Recommendation Agent', summary, () => recommend(profile))
  return { result, trace }
}

// Human checkpoint: the owner approves the proposed stack as is, or after editing it. Only tool ids from the catalog are accepted.
export async function runApprove({ toolIds, edited }, prevTrace) {
  const trace = continueTrace(prevTrace)
  const known = new Map(catalogTools.map(t => [t.id, t.name]))
  const ids = [...new Set((Array.isArray(toolIds) ? toolIds : []).map(String))].filter(id => known.has(id)).slice(0, 6)
  if (!ids.length) throw new Error('Choose at least one tool from the catalog to approve.')
  const result = await runStep(trace, 'Owner approval', `${ids.length} tools, ${edited ? 'edited by the owner' : 'approved as proposed'}`, async () => ({
    result: { approved: true, edited: !!edited, toolIds: ids, tools: ids.map(id => known.get(id)), approvedAt: new Date().toISOString() }, source: 'owner',
  }))
  return { result, trace }
}
