import type { ReactNode } from 'react'
import { connects, problemLabel, solvesProblem, type Tool } from '../lib/engine'
import { useStore } from '../lib/store'
import { Icon, NotVerified, ScoreRing, ToolMark, Wrap, scoreBand } from '../components/ui'

const SLOTS = 3
const setupText = (n: number) => (n <= 2 ? 'Quick to set up' : n === 3 ? 'Some setup needed' : 'More setup needed')

// Side by side, one column per tool: pick a tool at the top of each column, then read down.
export default function Compare() {
  const { tools, compare, setCompare, ranked, profile, picks, swap } = useStore()
  const chosen = compare.map(id => tools.find(t => t.id === id)).filter((t): t is Tool => !!t).slice(0, SLOTS)
  const score = (t: Tool) => ranked.find(r => r.tool.id === t.id)?.score
  const sw = profile?.software ?? []
  const inPlan = (t: Tool) => picks.some(p => p.toolId === t.id)
  const problemFor = (t: Tool) => profile?.problems.find(p => solvesProblem(t, p))
  const slots = [...chosen, ...Array(Math.max(0, Math.min(SLOTS, Math.max(2, chosen.length + 1)) - chosen.length)).fill(null)] as (Tool | null)[]
  const setSlot = (i: number, id: string) => {
    const next = slots.map(t => t?.id ?? '')
    next[i] = id
    setCompare([...new Set(next.filter(Boolean))])
  }
  const remove = (i: number) => setCompare(chosen.filter((_, j) => j !== i).map(t => t.id))

  const picker = (i: number, t: Tool | null) => (
    <div className="relative mx-auto w-full max-w-[220px]">
      <select value={t?.id ?? ''} onChange={e => e.target.value && setSlot(i, e.target.value)} aria-label={`Tool in column ${i + 1}`}
        className="w-full cursor-pointer appearance-none rounded-full border border-slate-300 bg-white py-2 pl-4 pr-9 text-sm font-medium text-slate-800 hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
        <option value="">Choose a tool</option>
        {tools.map(x => <option key={x.id} value={x.id} disabled={x.id !== t?.id && chosen.some(c => c.id === x.id)}>{x.name}</option>)}
      </select>
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true"><path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </div>
  )

  // Each section is one row of the comparison: a title, then one centred cell per column.
  const sections: [string, (t: Tool) => ReactNode][] = [
    ...(profile ? [['Fit for your business', (t: Tool) => { const s = score(t); return s === undefined ? <p className="text-slate-500">Added by you, not scored</p> : (
      <div className="flex flex-col items-center gap-2"><ScoreRing score={s} size={64} /><p className="font-semibold text-slate-900">{scoreBand(s).label}</p></div>
    ) }] as [string, (t: Tool) => ReactNode]] : []),
    ['Helps with', t => t.solves.length ? <ul className="space-y-1">{t.solves.map(p => <li key={p} className={profile?.problems.includes(p) ? 'font-medium text-slate-900' : 'text-slate-500'}>{problemLabel(p)}</li>)}</ul> : <NotVerified />],
    ['Price', t => {
      const p = t.pricing
      if (p.startingMonthly === null) return <div className="flex flex-col items-center gap-1"><NotVerified label="Price Not Verified" /><p className="text-xs text-slate-500">{p.display}</p></div>
      return <div><p className="text-2xl font-semibold tracking-tight text-slate-900">{p.startingMonthly === 0 ? 'Free' : `$${p.startingMonthly}`}<span className="text-sm font-normal text-slate-500">{p.startingMonthly === 0 ? ' plan' : '/mo'}</span></p>
        {p.startingMonthly === 0 && <p className="text-sm text-slate-500">{p.paidMonthly !== null ? `Paid plans from $${p.paidMonthly}/mo` : 'Paid plan price Not Verified'}</p>}</div>
    }],
    ...(sw.length ? [['Works with your software', (t: Tool) => (
      <ul className="space-y-1.5">{sw.map(s => { const ok = connects(t, s); return (
        <li key={s} className={`flex items-center justify-center gap-1.5 ${ok ? 'text-slate-900' : 'text-slate-400'}`}><Icon name={ok ? 'check' : 'x'} className={`h-4 w-4 ${ok ? 'text-brand-600' : ''}`} />{s}</li>
      ) })}</ul>
    )] as [string, (t: Tool) => ReactNode]] : []),
    ['Connects to', t => t.integrations.length ? <p className="text-slate-700">{t.integrations.join(', ')}</p> : <NotVerified />],
    ['Setup', t => (
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex gap-1" aria-hidden="true">{[1, 2, 3, 4, 5].map(n => <span key={n} className={`h-1.5 w-5 rounded-full ${n <= 6 - t.setup ? 'bg-brand-500' : 'bg-slate-200'}`} />)}</div>
        <p className="text-slate-700">{setupText(t.setup)}</p><p className="text-xs text-slate-400">Our estimate</p>
      </div>
    )],
    ['Your data', t => t.privacy.summary ? <p className="text-slate-700">{t.privacy.summary}</p> : <NotVerified />],
    ['Cancelling', t => t.cancellation ? <p className="text-slate-700">{t.cancellation}</p> : <NotVerified />],
    ['Watch out for', t => t.risks[0] ? <p className="text-slate-700">{t.risks[0]}</p> : <NotVerified />],
  ]

  const cols = { gridTemplateColumns: `repeat(${slots.length}, minmax(170px, 1fr))` }
  return (
    <Wrap className="max-w-5xl py-12">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight text-ink-900 sm:text-5xl">Compare tools</h1>
        <p className="mt-3 text-lg text-slate-600">Choose up to three tools and see them side by side.</p>
        {profile && <a href="#/plan" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"><Icon name="back" className="h-4 w-4" />Back to my plan</a>}
      </div>

      <div className="mt-10 overflow-x-auto pb-2">
        <div className="grid min-w-[520px] gap-x-6" style={cols}>
          {/* Column heads: picker, name, price, action */}
          {slots.map((t, i) => (
            <div key={`h${i}`} className="flex flex-col items-center px-1 text-center">
              {picker(i, t)}
              {t ? (
                <>
                  <div className="mt-8"><ToolMark tool={t} size="lg" /></div>
                  <h2 className="mt-4 text-xl font-semibold tracking-tight text-ink-900">{t.name.split(' (')[0]}</h2>
                  <p className="text-sm text-slate-500">{t.category}</p>
                  <div className="mt-4 flex flex-col items-center gap-2">
                    {profile && inPlan(t) ? <span className="chip bg-brand-50 px-3 py-1.5 text-brand-800"><Icon name="check" className="h-3.5 w-3.5" />In your plan</span>
                      : profile && !t.draft && problemFor(t) ? <button onClick={() => { swap(problemFor(t)!, t.id); location.hash = '#/plan' }} className="btn-primary btn-sm rounded-full px-4">Use in my plan</button>
                      : null}
                    <button onClick={() => remove(i)} className="text-xs font-medium text-slate-500 hover:text-slate-800">Remove</button>
                  </div>
                </>
              ) : (
                <div className="mt-8 flex h-40 w-full max-w-[220px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 text-sm text-slate-400">
                  <Icon name="plus" className="h-6 w-6" /><span className="mt-1">Add a tool</span>
                </div>
              )}
            </div>
          ))}

          {chosen.length > 0 && sections.map(([title, cell]) => (
            <div key={title} className="contents">
              <h3 className="col-span-full mt-10 border-t border-slate-200 pt-6 text-center text-xs font-semibold uppercase tracking-wider text-slate-400 sm:text-left">{title}</h3>
              {slots.map((t, i) => <div key={i} className="mt-4 px-1 text-center text-sm">{t ? cell(t) : null}</div>)}
            </div>
          ))}
        </div>
      </div>

      <p className="mt-12 text-center text-xs text-slate-500">Facts come from each vendor's public pages. Scores come from ToolStack's fixed rules. Confirm prices on the vendor's site before you buy.</p>
    </Wrap>
  )
}
