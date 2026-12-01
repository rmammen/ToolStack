// Orchestrator: plain code, not an LLM. Runs agents in order, passes each output to the next step,
// and records every step in a trace that the UI shows in the "How ToolStack decided" panel.
// The trace lives only in memory for the length of a request and is returned to the browser; nothing is stored on the server.
import { intake } from './intake.js'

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
