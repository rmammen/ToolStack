import { CATALOG, proposePicks, useStore } from '../lib/store'
import { problemLabel, rank, type Profile } from '../lib/engine'
import { Icon, ScoreGuide, ScoreRing, ToolMark, Wrap, scoreBand, type IconName } from '../components/ui'

const STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'chat', title: 'Describe your business', text: 'A few sentences in your own words. No forms, no jargon.' },
  { icon: 'spark', title: 'See your AI plan', text: 'Your biggest time-wasters, matched to tools that fit your budget and software.' },
  { icon: 'swap', title: 'Compare and adjust', text: 'Swap any tool, compare side by side, ask the advisor anything.' },
  { icon: 'check', title: 'Approve and pilot', text: 'A 30-day plan to test one tool at a time, with a way out before you pay.' },
]
const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'chat', title: 'Understands your business', text: 'Describe your week in plain words. The advisor picks out the jobs that take the most time.' },
  { icon: 'spark', title: 'Recommends the right tools', text: 'One tool for each problem, chosen from a catalog of trusted AI tools for small businesses.' },
  { icon: 'dollar', title: 'Shows the real cost', text: 'Prices, what works with your current software, and what happens to your data, all in one place.' },
  { icon: 'check', title: 'Plans a safe trial', text: 'A simple 30-day plan to test each tool, measure the results and cancel before you pay if it does not help.' },
]
const BENEFITS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'clock', title: 'Get hours back', text: 'Hand off missed calls, invoices, posts and customer questions to tools built for them.' },
  { icon: 'dollar', title: 'Stay within budget', text: 'Set a monthly amount, or $0, and your plan sticks to it.' },
  { icon: 'link', title: 'Keep your current software', text: 'See which tools connect to what you already use, like Square, QuickBooks or Instagram.' },
  { icon: 'shield', title: 'Avoid costly mistakes', text: 'Know the privacy and cancellation terms before you sign up, and test before you commit.' },
]
const FAQ: [string, string][] = [
  ['Is ToolStack free?', 'Yes. There is no sign-up, and ToolStack earns nothing from the tools it recommends.'],
  ['Do I need to know anything about AI?', 'No. Describe your business the way you would to a friend. Everything is explained in plain words.'],
  ['Does ToolStack buy or sign me up for anything?', 'No. You approve your plan, then decide for yourself which tools to try. Nothing is bought for you.'],
  ['What happens to the information I enter?', 'Your plan is saved in your own browser. Please leave out passwords, bank details and customer information.'],
  ['What if a price or detail is missing?', 'If we cannot confirm a fact on the vendor\'s own website, we show "Not Verified" instead of guessing.'],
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
    <div className="card p-5 shadow-lift">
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
      <p className="mt-4 text-xs text-slate-500">Scores out of 100 for this example business. <a href="#/#score" className="font-medium text-brand-700 underline">What do the scores mean?</a></p>
    </div>
  )
}

export default function Home() {
  const { profile } = useStore()
  const example = rank(CATALOG, EXAMPLE_PROFILE).find(r => r.tool.id === 'canva')!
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

      <section className="py-20">
        <Wrap className="max-w-4xl text-center">
          <Icon name="chat" className="mx-auto h-8 w-8 text-brand-600" />
          <blockquote className="mt-5 text-2xl font-semibold leading-snug tracking-tight text-ink-900 sm:text-3xl">"Small businesses are falling behind on AI, mostly because it is hard to see how it applies to them."</blockquote>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">ToolStack closes that gap. It starts with your business, not with the technology, and shows you exactly where AI can take work off your plate.</p>
        </Wrap>
      </section>

      <section className="border-t border-slate-200 bg-white py-16">
        <Wrap>
          <p className="eyebrow">What ToolStack does</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight text-ink-900">Your own AI advisor, without the sales pitch</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(f => (
              <div key={f.title} className="rounded-2xl border border-slate-200 p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon name={f.icon} className="h-5 w-5" /></span>
                <h3 className="mt-4 font-semibold text-ink-900">{f.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{f.text}</p>
              </div>
            ))}
          </div>
        </Wrap>
      </section>

      <section className="py-16">
        <Wrap className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="eyebrow">How it helps your business</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">Spend less time on busywork, and less money on the wrong tools</h2>
            <p className="mt-4 text-lg text-slate-600">Most owners don't need more software. They need the right one or two tools for the jobs that eat their week. ToolStack helps you find them and try them without risk.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {BENEFITS.map(b => (
              <li key={b.title} className="card p-5">
                <Icon name={b.icon} className="h-6 w-6 text-brand-700" />
                <h3 className="mt-3 font-semibold text-ink-900">{b.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{b.text}</p>
              </li>
            ))}
          </ul>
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

      <section className="py-16" id="score">
        <Wrap>
          <p className="eyebrow">Understanding the score</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight text-ink-900">Every tool gets a score out of 100. Here is what it means.</h2>
          <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
            <div className="card flex flex-col items-center justify-center p-6 text-center">
              <ScoreRing score={example.score} size={96} />
              <p className="mt-3 font-semibold text-ink-900">{example.score} out of 100: {scoreBand(example.score).label.toLowerCase()}</p>
              <p className="text-sm text-slate-600">{example.tool.name.split(' (')[0]} for an example coffee shop's social posts: it does the job, has a free plan and connects to Instagram.</p>
            </div>
            <div className="card p-6"><ScoreGuide /></div>
          </div>
        </Wrap>
      </section>

      <section className="border-y border-slate-200 bg-white py-16">
        <Wrap className="max-w-3xl">
          <h2 className="text-3xl font-bold tracking-tight text-ink-900">Common questions</h2>
          <div className="mt-6 divide-y divide-slate-200">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink-900">{q}<Icon name="plus" className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-45" /></summary>
                <p className="mt-2 text-slate-600">{a}</p>
              </details>
            ))}
          </div>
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
