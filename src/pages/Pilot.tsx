import { pilotPlan } from '../lib/pilot'
import { CATALOG, useStore } from '../lib/store'
import { LiveSteps } from '../components/Agent'
import { Empty, Icon, NotVerified, SourceBadge, ToolMark, Wrap } from '../components/ui'
import type { Tool } from '../lib/engine'

const HELP = [
  ['SCORE mentoring', 'https://www.score.org', 'Free one-on-one mentoring from volunteer business experts'],
  ['Find local SBA assistance', 'https://www.sba.gov/local-assistance', 'SBA offices and Small Business Development Centers near you'],
  ['Maryland Small Business Development Center', 'https://www.mdsbdc.umd.edu', 'Free consulting for Maryland small businesses'],
  ['FTC: Cybersecurity for Small Business', 'https://www.ftc.gov/business-guidance/small-businesses/cybersecurity', 'Plain-language guidance on protecting customer data'],
]

export default function Pilot() {
  const { profile, approval, pilotDone, togglePilot, resetPilot, busy, messages } = useStore()
  if (!profile) return <Wrap className="py-16"><Empty title="Describe your business first" text="Your pilot plan is built from your approved tools." action={<a href="#/start" className="btn-primary">Describe my business</a>} /></Wrap>
  if (!approval) return <Wrap className="py-16"><Empty icon="check" title="Approve your stack first" text="Review your recommended tools, swap any you like, then approve. Your 30-day plan is built only after you approve." action={<a href="#/plan" className="btn-primary">Review my plan</a>} /></Wrap>

  const tools = approval.toolIds.map(id => CATALOG.find(t => t.id === id)).filter((t): t is Tool => !!t)
  const plan = pilotPlan(profile, tools)
  const total = plan.weeks.reduce((n, w) => n + w.items.length, 0)
  const checked = plan.weeks.reduce((n, w, wi) => n + w.items.filter((_, ii) => pilotDone[`${wi}-${ii}`]).length, 0)
  const current = plan.weeks.findIndex((w, wi) => w.items.some((_, ii) => !pilotDone[`${wi}-${ii}`]))
  const kickoff = [...messages].reverse().find(m => m.role === 'advisor')

  return (
    <Wrap className="py-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Your 30-day pilot</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink-900">Test before you commit</h1>
          <p className="mt-2 max-w-2xl text-slate-600">Try one tool on one task, measure what changes, then keep, change or cancel before the next bill. Your progress is saved in this browser.</p>
        </div>
        <div className="flex gap-2 no-print"><button onClick={() => print()} className="btn-ghost btn-sm"><Icon name="print" className="h-3.5 w-3.5" />Print</button><a href="#/plan" className="btn-quiet btn-sm">Edit plan</a></div>
      </div>

      {busy?.intent === 'pilot' ? <div className="mt-6"><LiveSteps status={busy.status} steps={busy.steps} /></div>
        : kickoff && /pilot/i.test(kickoff.text) && (
          <div className="mt-6 rounded-2xl border border-violet-200 bg-violet-50/60 p-4 text-sm text-slate-800 fade">
            <div className="flex items-center gap-2"><Icon name="spark" className="h-4 w-4 text-violet-700" /><span className="font-semibold text-violet-950">Advisor</span>{kickoff.source && <SourceBadge source={kickoff.source} />}</div>
            <p className="mt-2">{kickoff.text}</p>
          </div>
        )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {plan.weeks.map((w, wi) => {
            const wDone = w.items.every((_, ii) => pilotDone[`${wi}-${ii}`])
            return (
              <section key={w.title} className={`card p-5 ${wi === current ? 'ring-2 ring-brand-400' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-ink-900">{w.title}</h2>
                  {wDone ? <span className="chip bg-brand-50 text-brand-800"><Icon name="check" className="h-3 w-3" />Done</span> : wi === current && <span className="chip bg-accent-50 text-accent-700">This week</span>}
                </div>
                <p className="mt-1 text-sm text-slate-600">{w.goal}</p>
                <ul className="mt-3 space-y-2">
                  {w.items.map((it, ii) => { const k = `${wi}-${ii}`, on = !!pilotDone[k]; return (
                    <li key={k}>
                      <button type="button" role="checkbox" aria-checked={on} onClick={() => togglePilot(k)} className={`flex w-full gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition ${on ? 'border-brand-200 bg-brand-50 text-slate-500 line-through decoration-slate-300' : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'}`}>
                        <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300'}`}>{on && <Icon name="check" className="h-3 w-3" />}</span>
                        <span>{it}</span>
                      </button>
                    </li>
                  ) })}
                </ul>
              </section>
            )
          })}
          {checked === total && (
            <section className="card border-2 border-brand-500 p-6 fade">
              <h2 className="text-xl font-semibold text-ink-900">Pilot complete. What next?</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                <li>Keep what hit its goal and set a reminder to review it every quarter.</li>
                <li>Cancel what did not, after exporting your data.</li>
                <li>Pick your next biggest time-waster and run a new pilot.</li>
              </ul>
              <div className="mt-4 flex gap-2"><a href="#/plan" className="btn-primary">Back to my plan</a><button onClick={resetPilot} className="btn-ghost">Reset checklist</button></div>
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="card p-5">
            <p className="text-sm text-slate-500">Progress</p>
            <p className="text-2xl font-bold tabular-nums text-ink-900">{checked} of {total}</p>
            <div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${(checked / total) * 100}%` }} /></div>
            <p className="mt-4 text-sm text-slate-500">Known cost to start</p>
            <p className="font-semibold tabular-nums text-ink-900">${plan.knownMonthly} a month{plan.unknownPriceCount > 0 && <span className="font-normal text-amber-800"> + {plan.unknownPriceCount} Not Verified</span>}</p>
          </section>
          <section className="card p-5">
            <h2 className="font-semibold text-ink-900">Tools in this pilot</h2>
            <ul className="mt-3 space-y-3">
              {plan.tools.map(t => (
                <li key={t.id} className="text-sm">
                  <div className="flex items-center gap-2"><ToolMark tool={t} size="sm" /><span className="font-semibold text-slate-900">{t.name}</span></div>
                  <p className="mt-1 text-slate-600"><span className="font-medium text-slate-700">To cancel:</span> {t.cancellation ?? <NotVerified />}</p>
                  {t.risk && <p className="mt-0.5 text-slate-600"><span className="font-medium text-slate-700">Watch out:</span> {t.risk}</p>}
                </li>
              ))}
            </ul>
          </section>
          <section className="card p-5">
            <h2 className="font-semibold text-ink-900">How you will measure it</h2>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700">{plan.metrics.map(m => <li key={m} className="flex gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{m}</li>)}</ul>
          </section>
          <section className="card p-5">
            <h2 className="font-semibold text-ink-900">Free expert help</h2>
            <ul className="mt-2 space-y-2 text-sm">{HELP.map(([n, u, d]) => <li key={n}><a href={u} target="_blank" rel="noreferrer" className="font-medium text-brand-700 underline">{n}</a><p className="text-slate-500">{d}</p></li>)}</ul>
          </section>
        </aside>
      </div>
    </Wrap>
  )
}
