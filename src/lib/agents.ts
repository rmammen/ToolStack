// Browser side of the agent pipeline: types for agent results and the trace, plus the API calls.
import type { Profile } from './engine'

export type TraceStep = {
  step: number; agent: string; inputSummary: string; output: unknown
  source: 'claude' | 'fallback' | 'owner'; tokens: { input: number; output: number } | null; ms: number; at: string; note?: string
}
export type Task = { task: string; hoursPerWeek: number | null; hoursAreEstimate: boolean; problemId: string | null }
export type IntakeResult = { profile: Profile; employeesStated: boolean; tasks: Task[]; assumptions: string[]; source: 'claude' | 'fallback' }

async function post<T>(path: string, body: unknown): Promise<{ result: T; trace: TraceStep[] }> {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({ error: 'The ToolStack server is not reachable right now.' }))
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.')
  return j
}

export const runIntake = (text: string, budget: number | null) => post<IntakeResult>('/api/agents/intake', { text, budget })

// Example persona for the "Try an example" button.
export const EXAMPLE = {
  text: "I run a coffee shop called Bean There with 6 employees. We use Square for payments and Instagram for posts. During the morning rush the phone keeps ringing and we miss calls about catering orders. I spend about 4 hours a week making social media posts and 3 hours on bookkeeping in QuickBooks. Customers message us on Instagram asking about our hours and menu, and it takes a while to answer them all.",
  budget: '100',
}
