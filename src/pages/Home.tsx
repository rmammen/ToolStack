import { CATALOG, proposePicks, useStore } from '../lib/store'
import { problemLabel, rank, type Profile } from '../lib/engine'
import { BarrierChart, SizeChart } from '../components/Charts'
import { Icon, ScoreRing, ToolMark, Wrap, type IconName } from '../components/ui'

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'chat', title: 'Describe your business', text: 'A few sentences in your own words. No forms, no jargon.' },
  { icon: 'spark', title: 'See your AI plan', text: 'Your biggest time-wasters, matched to tools that fit your budget and software.' },
  { icon: 'swap', title: 'Compare and adjust', text: 'Swap any tool, compare side by side, ask the advisor anything.' },
  { icon: 'check', title: 'Approve and pilot', text: 'A 30-day plan to test one tool at a time, with a way out before you pay.' },
]
const PRINCIPLES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'list', title: 'Scores you can check', text: 'Every tool gets a score out of 100 from fixed rules: fit, price, integrations, setup and reliability. Same answers, same score.' },
  { icon: 'shield', title: 'Not Verified, never guessed', text: 'If we cannot confirm a price or privacy term on the vendor\'s site, we say so. The AI is not allowed to fill gaps.' },
  { icon: 'check', title: 'You approve everything', text: 'Nothing is final until you approve your stack. The pilot plan is only built after you do.' },
  { icon: 'dollar', title: 'Independent and free', text: 'No sign-up and no vendor commissions. Your answers stay in your browser.' },
]

// The example coffee shop's real result from the scoring engine (not a mock-up).
const EXAMPLE_PROFILE: Profile = { businessName: 'Bean There', businessType: 'restaurant', problems: ['missed_calls', 'customer_messages', 'marketing_content', 'bookkeeping'], software: ['Square', 'QuickBooks', 'Instagram'], budget: 100, budgetKnown: true, employees: 6 }
function PlanPreview() {
  const ranked = rank(CATALOG, EXAMPLE_PROFILE)
  const rows = proposePicks(EXAMPLE_PROFILE).map(p => ({ p, s: ranked.find(r => r.tool.id === p.toolId)! }))
  const cost = rows.reduce((n, r) => n + (r.s.tool.pricing.startingMonthly ?? 0), 0)
  return (
    <div className="card p-5 shadow-lift" aria-hidden="true">
      <div className="flex items-center justify-between">
        <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Example plan</p><p className="font-semibold text-slate-900">Bean There, a 6-person coffee shop</p></div>
        <span className="chip bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200">${cost} of $100 budget</span>
      </div>
      <ul className="mt-4 space-y-2.5">
        {rows.map(({ p, s }) => (
          <li key={p.toolId} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
            <ToolMark tool={s.tool} size="sm" />
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-slate-900">{s.tool.name.split(' (')[0]}</p><p className="text-xs text-slate-500">{problemLabel(p.problem)} · {s.tool.pricing.startingMonthly === null ? 'Price Not Verified' : s.tool.pricing.startingMonthly === 0 ? 'Free plan' : `$${s.tool.pricing.startingMonthly}/mo`}</p></div>
            <ScoreRing score={s.score} size={40} />
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-slate-500">Scores out of 100 from ToolStack's fixed scoring rules, for this example business.</p>
    </div>
  )
}

export default function Home() {
  const { profile } = useStore()
  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_85%_10%,rgba(27,156,120,0.10),transparent),radial-gradient(40%_50%_at_0%_100%,rgba(249,115,22,0.06),transparent)]" aria-hidden="true" />
        <Wrap className="relative grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="eyebrow">For small businesses and startups</p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink-900 sm:text-5xl lg:text-[56px] lg:leading-[1.05]">Find the AI tools that actually fit your business.</h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600">Tell our AI advisor about your business in plain words. In under a minute you'll see which tools solve your real problems, what they cost, whether they work with your software, and how to try them safely for 30 days.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href={profile ? '#/plan' : '#/start'} className="btn-primary btn-lg">{profile ? 'Open my plan' : 'Get my free AI plan'}<Icon name="arrow" /></a>
              <a href="#/start?example=coffee" className="btn-ghost btn-lg">See an example</a>
            </div>
            <p className="mt-4 text-sm text-slate-500">Free · No sign-up · About 2 minutes</p>
          </div>
          <PlanPreview />
        </Wrap>
      </section>

      <section className="py-16">
        <Wrap>
          <p className="eyebrow">Why ToolStack</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-ink-900">Small businesses are falling behind on AI, mostly because it is hard to see how it applies to them.</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              ['About 1 in 5', 'U.S. businesses used AI as of May 2026 (19.8%).', 'story'],
              ['65%', 'of firms not planning to use AI say it is "not applicable to this business."', 'wp'],
              ['8%', 'average AI adoption in accommodation and food services, one of the lowest sectors (late 2025).', 'fed'],
            ].map(([big, text]) => (
              <div key={big} className="card p-6"><p className="text-4xl font-bold tracking-tight text-brand-700">{big}</p><p className="mt-2 text-slate-600">{text}</p></div>
            ))}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2"><SizeChart /><BarrierChart /></div>
          <p className="mt-4 max-w-3xl text-slate-600">ToolStack answers exactly those barriers: it shows which AI tools apply to the work you described, explains what each one does in plain words, and puts privacy and cancellation terms on every tool. <a href="#/about#evidence" className="font-medium text-brand-700 underline">See all sources</a>.</p>
        </Wrap>
      </section>

      <section className="border-y border-slate-200 bg-white py-16">
        <Wrap>
          <p className="eyebrow">How it works</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">From "where do I start?" to a tested tool in 30 days</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon name={s.icon} className="h-5 w-5" /></span><span className="text-sm font-semibold text-slate-400">Step {i + 1}</span></div>
                <h3 className="mt-4 font-semibold text-ink-900">{s.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{s.text}</p>
              </li>
            ))}
          </ol>
        </Wrap>
      </section>

      <section className="py-16">
        <Wrap>
          <h2 className="text-3xl font-bold tracking-tight text-ink-900">Advice you can trust</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRINCIPLES.map(p => (
              <div key={p.title} className="card p-5">
                <Icon name={p.icon} className="h-6 w-6 text-brand-700" />
                <h3 className="mt-3 font-semibold text-ink-900">{p.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{p.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 rounded-3xl bg-ink-900 px-6 py-12 text-center sm:px-12">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">Ready to see which AI tools fit your business?</h2>
            <p className="mt-2 text-slate-300">Describe it in a few sentences. You can change anything later.</p>
            <a href={profile ? '#/plan' : '#/start'} className="btn mt-6 bg-white px-6 py-3.5 text-base text-ink-900 hover:bg-slate-100 rounded-2xl">{profile ? 'Open my plan' : 'Get my free AI plan'}<Icon name="arrow" /></a>
          </div>
        </Wrap>
      </section>
    </>
  )
}
