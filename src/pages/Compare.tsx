import type { ReactNode } from 'react'
import { connects, problemLabel, solvesProblem, type Tool } from '../lib/engine'
import { useStore } from '../lib/store'
import { Empty, Icon, NotVerified, Price, ScoreRing, ToolMark, Wrap } from '../components/ui'

// What it realistically costs: a free plan whose known paid plan costs more is compared at the paid price.
const realPrice = (t: Tool) => (t.pricing.startingMonthly === null ? null : t.pricing.paidMonthly ?? t.pricing.startingMonthly)

export default function Compare() {
  const { tools, compare, setCompare, toggleCompare, ranked, profile, picks, swap } = useStore()
  const chosen = compare.map(id => tools.find(t => t.id === id)).filter((t): t is Tool => !!t)
  const score = (t: Tool) => ranked.find(r => r.tool.id === t.id)?.score
  const add = (id: string) => id && setCompare([...compare, id])

  const picker = (
    <select className="input max-w-xs" value="" onChange={e => add(e.target.value)} aria-label="Add a tool to compare" disabled={chosen.length >= 3}>
      <option value="">{chosen.length >= 3 ? 'Up to 3 tools' : 'Add a tool to compare'}</option>
      {tools.filter(t => !compare.includes(t.id)).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
  )
  if (chosen.length === 0) return <Wrap className="py-16"><Empty icon="list" title="Compare tools side by side" text="Pick two or three tools to see price, fit, integrations and privacy next to each other." action={<>{picker}<a href="#/tools" className="btn-ghost">Browse tools</a></>} /></Wrap>

  // Plain verdicts from the facts, so the owner sees the answer before the table.
  const known = chosen.filter(t => realPrice(t) !== null)
  const cheapest = known.length ? known.reduce((a, b) => (realPrice(a)! <= realPrice(b)! ? a : b)) : null
  const best = profile ? chosen.reduce((a, b) => ((score(a) ?? 0) >= (score(b) ?? 0) ? a : b)) : null
  const easiest = chosen.reduce((a, b) => (a.setup <= b.setup ? a : b))
  const sw = profile?.software ?? []
  const inPlan = (t: Tool) => picks.some(p => p.toolId === t.id)
  const problemFor = (t: Tool) => profile?.problems.find(p => solvesProblem(t, p))

  const rows: [string, (t: Tool) => ReactNode][] = [
    ...(profile ? [['Fit for you', (t: Tool) => score(t) !== undefined ? <div className="flex items-center gap-2"><ScoreRing score={score(t)!} size={44} />{t === best && chosen.length > 1 && <span className="chip bg-brand-50 text-brand-800">Best fit</span>}</div> : <span className="text-slate-500">Added by you, not scored</span>] as [string, (t: Tool) => ReactNode]] : []),
    ['Price', t => <div><Price tool={t} />{t === cheapest && chosen.length > 1 && <span className="chip ml-1 bg-brand-50 text-brand-800">Lowest known</span>}</div>],
    ['Helps with', t => t.solves.length ? t.solves.map(problemLabel).join(', ') : <NotVerified />],
    ...(profile ? [['Works with your software', (t: Tool) => sw.length === 0 ? <span className="text-slate-500">You listed none</span> : sw.filter(s => connects(t, s)).length ? <span className="font-medium text-brand-800">{sw.filter(s => connects(t, s)).join(', ')}</span> : <NotVerified label="No listed connection" />] as [string, (t: Tool) => ReactNode]] : []),
    ['All integrations', t => t.integrations.length ? t.integrations.join(', ') : <NotVerified />],
    ['Setup effort', t => <span>{t.setup} of 5 {t === easiest && chosen.length > 1 && <span className="chip bg-brand-50 text-brand-800">Easiest</span>}</span>],
    ['Your data', t => t.privacy.summary ?? <NotVerified />],
    ['Cancelling', t => t.cancellation ?? <NotVerified />],
    ['Watch out', t => t.risks[0] ?? <NotVerified />],
  ]

  return (
    <Wrap className="py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Compare</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink-900">{chosen.map(t => t.name.split(' (')[0]).join(' vs ')}</h1>
        </div>
        <div className="flex gap-2">{picker}{profile && <a href="#/plan" className="btn-ghost shrink-0"><Icon name="back" />Back to plan</a>}</div>
      </div>

      {chosen.length > 1 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {best && <div className="card p-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Best fit for you</p><p className="mt-1 font-semibold text-ink-900">{best.name}</p><p className="text-sm text-slate-500">Score {score(best)} of 100</p></div>}
          <div className="card p-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Lowest known paid price</p><p className="mt-1 font-semibold text-ink-900">{cheapest ? cheapest.name : 'Not Verified'}</p><p className="text-sm text-slate-500">{cheapest ? <Price tool={cheapest} /> : 'No price confirmed for these tools'}</p></div>
          <div className="card p-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Easiest to set up</p><p className="mt-1 font-semibold text-ink-900">{easiest.name}</p><p className="text-sm text-slate-500">{easiest.setup} of 5, our estimate</p></div>
        </div>
      )}

      <div className="mt-6 overflow-x-auto card">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr>
              <th className="w-44 p-4 text-left align-bottom text-xs font-semibold uppercase tracking-wider text-slate-400" scope="col">Tool</th>
              {chosen.map(t => (
                <th key={t.id} scope="col" className="p-4 text-left align-top">
                  <div className="flex items-start gap-3"><ToolMark tool={t} size="sm" /><div className="min-w-0"><p className="font-semibold text-ink-900">{t.name}</p><p className="text-xs font-normal text-slate-500">{t.category}</p></div>
                    <button onClick={() => toggleCompare(t.id)} className="ml-auto rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={`Remove ${t.name} from comparison`}><Icon name="x" className="h-4 w-4" /></button></div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, f]) => (
              <tr key={k} className="border-t border-slate-100 align-top">
                <th scope="row" className="p-4 text-left font-semibold text-slate-700">{k}</th>
                {chosen.map(t => <td key={t.id} className="p-4 text-slate-700">{f(t)}</td>)}
              </tr>
            ))}
            {profile && (
              <tr className="border-t border-slate-100">
                <th scope="row" className="p-4 text-left font-semibold text-slate-700">Your plan</th>
                {chosen.map(t => { const p = problemFor(t); return (
                  <td key={t.id} className="p-4">{inPlan(t) ? <span className="chip bg-brand-50 text-brand-800"><Icon name="check" className="h-3 w-3" />In your plan</span>
                    : t.draft ? <span className="text-xs text-slate-500">Tools you add are not used in the plan</span>
                    : p ? <button onClick={() => { swap(p, t.id); location.hash = '#/plan' }} className="btn-primary btn-sm">Use for {problemLabel(p).toLowerCase()}</button>
                    : <span className="text-xs text-slate-500">Does not match your challenges</span>}</td>
                ) })}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">Facts come from vendors' public pages. Scores come from ToolStack's fixed rules. Confirm prices on the vendor's site before you buy.</p>
    </Wrap>
  )
}
