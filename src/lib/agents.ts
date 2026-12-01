// Browser side of the agent pipeline: types for agent results and the trace, plus the API calls.
import type { Profile } from './engine'

export type TraceStep = {
  step: number; agent: string; inputSummary: string; output: unknown
  source: 'ai' | 'fallback' | 'owner'; tokens: { input: number; output: number } | null; ms: number; at: string; note?: string
}
export type Task = { task: string; hoursPerWeek: number | null; hoursAreEstimate: boolean; problemId: string | null }
export type IntakeResult = { profile: Profile; employeesStated: boolean; tasks: Task[]; assumptions: string[]; source: 'ai' | 'fallback' }

async function post<T>(path: string, body: unknown): Promise<{ result: T; trace: TraceStep[] }> {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({ error: 'The ToolStack server is not reachable right now.' }))
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Please try again.')
  return j
}

export const runIntake = (text: string, budget: number | null) => post<IntakeResult>('/api/agents/intake', { text, budget })

export type StackPick = { problem: string; toolId: string; tool: string; score: number; price: string; priceVerified: boolean }
export type Recommendation = {
  stack: {
    picks: StackPick[]; knownMonthlyCost: number; toolsWithPriceNotVerified: string[]; budget: string; overBudget: boolean
    // Older saved results may not have this field.
    leftOutToStayWithinBudget?: { problem: string; toolId: string; tool: string; score: number; price: string; monthly: number | null }[]
    swappedToStayWithinBudget?: { problem: string; fromToolId: string; from: string; fromMonthly: number | null; toToolId: string; to: string; toMonthly: number | null }[]
  }
  top: { toolId: string; tool: string; score: number }[]
  explanation: string; toolCalls: { tool: string; input: unknown }[]; source: 'ai' | 'fallback'
}
export type Approval = { approved: true; edited: boolean; toolIds: string[]; tools: string[]; approvedAt: string }

// The profile sent to the agents leaves out questionnaire answers; the server only uses these fields.
const core = (p: Profile) => ({ businessName: p.businessName, businessType: p.businessType, problems: p.problems, software: p.software, budget: p.budget, budgetKnown: p.budgetKnown, employees: p.employees })
export const profileKey = (p: Profile) => JSON.stringify(core(p))
export const runRecommend = (p: Profile, trace: TraceStep[]) => post<Recommendation>('/api/agents/recommend', { profile: core(p), trace })
export const runApprove = (toolIds: string[], edited: boolean, trace: TraceStep[]) => post<Approval>('/api/agents/approve', { toolIds, edited, trace })

// Example persona for the "Try an example" button.
export const EXAMPLE = {
  text: "I run a coffee shop called Bean There with 6 employees. We use Square for payments and Instagram for posts. During the morning rush the phone keeps ringing and we miss calls about catering orders. I spend about 4 hours a week making social media posts and 3 hours on bookkeeping in QuickBooks. Customers message us on Instagram asking about our hours and menu, and it takes a while to answer them all.",
  budget: '100',
}

// Research Agent: each fact carries the quote it came from. verified is decided by server code, not the model.
export type Fact<T> = { value: T | null; quote: string | null; sourceUrl: string; verified: boolean; rejected?: T; suggestion?: string }
export type ResearchLabel = {
  name: Fact<string>; category: Fact<string>; startingMonthlyPrice: Fact<number>; freePlan: Fact<boolean>
  integrations: Fact<string>[]; features: Fact<string>[]; privacy: Fact<string>; cancellation: Fact<string>
}
export type ResearchResult = {
  pageUrl: string; label: ResearchLabel; draft: import('./engine').Tool; privacyUrl: string | null; pricingUrl: string | null
  counts: { verified: number; total: number; rejected: number }; source: 'ai' | 'fallback'
}
export const runResearch = (url: string) => post<ResearchResult>('/api/agents/research', { url })
