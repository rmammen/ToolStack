// The 30-day pilot plan. Deterministic: built only from the approved tools and the owner's profile.
// Used by the Pilot page and by the advisor's create_pilot_plan tool, so both always show the same plan.
import { connects, isBuiltInProblem, problemLabel, solvesProblem, type Profile, type Tool } from './engine.ts'

const METRIC: Record<string, string> = {
  missed_calls: 'Missed calls per week (goal: cut in half)',
  scheduling: 'No-shows per week and minutes spent booking',
  invoicing: 'Days from finished job to invoice, and overdue invoices',
  bookkeeping: 'Hours per week on bookkeeping',
  marketing_content: 'Posts published per week and minutes per post',
  email_marketing: 'Emails sent per month and open rate',
  customer_messages: 'Typical time to answer a customer',
  reviews: 'New reviews per month and share answered',
  admin_automation: 'Hours per week of repetitive admin',
}
export const successMetric = (p: string) => (isBuiltInProblem(p) ? METRIC[p] : `Hours per week spent on ${p.toLowerCase()}`)

export type PilotWeek = { title: string; goal: string; items: string[] }
export type PilotPlan = {
  tools: { id: string; name: string; problem: string | null; cancellation: string | null; risk: string | null; priceKnown: boolean }[]
  weeks: PilotWeek[]
  metrics: string[]
  knownMonthly: number
  unknownPriceCount: number
}

export function pilotPlan(profile: Profile, tools: Tool[]): PilotPlan {
  const withProblem = tools.map(t => ({ t, problem: profile.problems.find(p => solvesProblem(t, p)) ?? null }))
  const first = withProblem[0], second = withProblem[1]
  const links = (t: Tool) => profile.software.filter(s => connects(t, s))
  const task = (p: string | null) => (p ? problemLabel(p).toLowerCase() : 'one task')
  const weeks: PilotWeek[] = [
    { title: 'Week 1: Get ready', goal: 'Write down how things work today, then set up your first tool. Do not change how you work yet.', items: [
      `Write down this week's numbers: ${profile.problems.map(successMetric).join('; ')}`,
      'Confirm each price on the vendor website, especially any marked Not Verified',
      `Read the privacy and cancellation terms for ${tools.map(t => t.name).join(', ') || 'each tool'}`,
      'Decide what the AI must never do, such as give refunds, quote prices or take card numbers',
      first ? `Sign up for ${first.t.name} on a free or month-to-month plan and add a calendar reminder 3 days before any billing date` : 'Pick your first tool',
    ] },
    { title: 'Week 2: Try one tool on one task', goal: 'Turn on one tool for one job, with a person checking its work.', items: [
      first ? `Connect ${first.t.name} to ${links(first.t).join(' and ') || 'the software you already use, if it lists a connection'}` : 'Connect your first tool',
      `Use it only for ${task(first?.problem ?? null)} and keep your old way as a backup`,
      'Have a person check every AI answer for the first 5 days',
      'Spend 20 minutes showing your team what the tool does and how to step in',
    ] },
    { title: 'Week 3: Measure and add the next tool', goal: 'Compare with Week 1, then decide whether to add more.', items: [
      'Compare your numbers with Week 1',
      'Write down every AI mistake and how it was caught',
      second ? `If Week 2 went well, set up ${second.t.name} for ${task(second.problem)}` : 'Fine-tune the tool instructions and answers',
      'Check the billing page for extra charges',
      'Ask five customers how it felt',
    ] },
    { title: 'Week 4: Keep, change or cancel', goal: 'Decide with your numbers, before the next bill.', items: [
      'Keep a tool only if it hit its goal with no serious mistakes',
      'Compare what it really costs with the time it saved',
      'Cancel anything that missed its goal before the next billing date, and export your data first',
      'Book a free SCORE mentor or Small Business Development Center session to review the results',
    ] },
  ]
  return {
    tools: withProblem.map(({ t, problem }) => ({ id: t.id, name: t.name, problem, cancellation: t.cancellation, risk: t.risks[0] ?? null, priceKnown: t.pricing.startingMonthly !== null })),
    weeks,
    metrics: profile.problems.map(successMetric),
    knownMonthly: tools.reduce((n, t) => n + (t.pricing.startingMonthly ?? 0), 0),
    unknownPriceCount: tools.filter(t => t.pricing.startingMonthly === null).length,
  }
}
