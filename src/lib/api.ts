// Browser side of the advisor: types and the two server calls (the advisor, which streams its steps, and approval).
import type { Profile } from './engine'

export type TraceStep = {
  step: number; at: number; type: 'tool' | 'model' | 'note'; actor: 'ai' | 'rules'
  name: string; label: string; summary: string; ms: number; ok?: boolean; tokens?: { input: number; output: number }
}
export type Task = { task: string; hoursPerWeek: number | null; hoursAreEstimate: boolean; problemId: string | null }
export type Pick = { problem: string; toolId: string }
export type Fact<T> = { value: T | null; quote: string | null; sourceUrl: string; verified: boolean; rejected?: T; suggestion?: string }
export type Research = {
  pageUrl: string; draft: import('./engine').Tool; counts: { verified: number; total: number; rejected: number }; source: 'ai' | 'fallback'
  label: { name: Fact<string>; category: Fact<string>; startingMonthlyPrice: Fact<number>; freePlan: Fact<boolean>; integrations: Fact<string>[]; features: Fact<string>[]; privacy: Fact<string>; cancellation: Fact<string> }
}
export type AdvisorResult = {
  reply: string; source: 'ai' | 'rules' | 'mixed'; note: string | null
  question: { question: string; options: string[] } | null
  profile: Profile | null; intake: { tasks: Task[]; assumptions: string[]; employeesStated: boolean } | null
  picks: Pick[] | null; compare: string[] | null; research: Research | null; pilot: boolean
  trace: TraceStep[]; usage: { input: number; output: number }; ms: number; model: string | null
}
export type Message = { role: 'owner' | 'advisor'; text: string; source?: AdvisorResult['source']; question?: AdvisorResult['question']; compare?: string[] | null; research?: Research | null }
export type Approval = { toolIds: string[]; tools: string[]; approvedAt: string }
export type Session = { profile: Profile | null; picks: Pick[]; approval: Approval | null }

// Runs the advisor. onEvent receives live status lines and trace steps while it works.
export async function askAdvisor(
  body: { intent: 'describe' | 'chat' | 'research' | 'pilot'; messages: Message[]; session: Session; budget?: number | null },
  onEvent: (e: { type: 'status'; text: string } | { type: 'step'; step: TraceStep }) => void,
): Promise<AdvisorResult> {
  const r = await fetch('/api/advisor', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, messages: body.messages.slice(-12).map(m => ({ role: m.role, text: m.text })) }),
  }).catch(() => { throw new Error('ToolStack is not reachable right now. Check your connection and try again.') })
  if (!r.ok || !r.body) {
    const j = await r.json().catch(() => ({}))
    throw new Error(j.error || 'Something went wrong. Please try again.')
  }
  const reader = r.body.getReader(), dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (value) buf += dec.decode(value, { stream: true })
    let i
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1)
      if (!line) continue
      const e = JSON.parse(line)
      if (e.type === 'done') return e.result
      if (e.type === 'error') throw new Error(e.error)
      onEvent(e)
    }
    if (done) throw new Error('The connection closed before the advisor finished. Please try again.')
  }
}

export async function approve(toolIds: string[]): Promise<Approval> {
  const r = await fetch('/api/approve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ toolIds }) })
    .catch(() => { throw new Error('ToolStack is not reachable right now.') })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Could not save your approval.')
  return j.approval
}

// Example businesses, opened from the home page's "See an example" button. Written by the ToolStack team for demos.
export const EXAMPLES = [
  { id: 'coffee', label: 'Coffee shop', budget: '100', text: "I run a coffee shop called Golden Hour Coffee with 6 employees. We use Square for payments and Instagram for posts. During the morning rush the phone keeps ringing and we miss calls about catering orders. I spend about 4 hours a week making social media posts and 3 hours on bookkeeping in QuickBooks. Customers message us on Instagram asking about our hours and menu, and it takes a while to answer them all." },
  { id: 'startup', label: 'Online store startup', budget: '', text: "We're a 3-person startup selling handmade candles online through Shopify. Most of my day goes to answering the same customer emails about shipping and returns. We want to start a newsletter but never find the time, and our books are a mess of receipts in a Google Sheet." },
  { id: 'hvac', label: 'HVAC contractor', budget: '150', text: "I own an HVAC company called CoolAir Services with 4 technicians. We use QuickBooks and Google Workspace. Customers call to book repairs while we're out on jobs and we miss a lot of those calls. Writing invoices and chasing late payments takes me about 6 hours a week. We almost never ask happy customers for Google reviews." },
]
