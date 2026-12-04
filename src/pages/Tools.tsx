import { useMemo, useState } from 'react'
import { PROBLEMS, problemLabel, type Tool } from '../lib/engine'
import type { Fact, Research } from '../lib/api'
import { useStore } from '../lib/store'
import { LiveSteps } from '../components/Agent'
import { Drawer, ErrorBanner, Icon, NotVerified, Price, ToolLabel, ToolMark, Verified, Wrap } from '../components/ui'

function FactRow<T>({ k, f, show = (v: T) => String(v) }: { k: string; f: Fact<T>; show?: (v: T) => string }) {
  return (
    <div className="border-t border-slate-200 py-3 text-sm">
      <div className="flex items-center justify-between gap-2"><span className="font-semibold text-slate-900">{k}</span>{f.verified ? <Verified label="Quote found on page" /> : <NotVerified />}</div>
      {f.verified ? <p className="mt-1 text-slate-800">{show(f.value as T)}</p> : f.suggestion ? <p className="mt-1 text-slate-500">Possible: {f.suggestion} (not confirmed)</p> : null}
      {f.quote && <p className="mt-1 border-l-2 border-brand-300 pl-2 text-xs italic text-slate-500">"{f.quote}"</p>}
      {f.rejected !== undefined && <p className="mt-1 text-xs text-amber-800">Rejected: the AI proposed "{String(f.rejected)}" but its quote was not on the page.</p>}
    </div>
  )
}

// Review a vendor label drafted by the advisor's research tool. Only quote-checked facts are kept.
export function ResearchReview({ r, onDone }: { r: Research; onDone?: () => void }) {
  const { addDraft, drafts } = useStore()
  const l = r.label
  const saved = drafts.some(d => d.id === r.draft.id)
  return (
    <div>
      <div className="flex items-center gap-3"><ToolMark tool={r.draft} size="lg" /><div><p className="text-lg font-bold text-slate-900">{r.draft.name}</p><a href={r.pageUrl} target="_blank" rel="noreferrer" className="text-sm text-brand-700 underline break-all">{r.pageUrl}</a></div></div>
      <div className={`mt-4 rounded-xl p-3 text-sm ${r.counts.verified ? 'bg-brand-50 text-brand-900' : 'bg-amber-50 text-amber-900'}`}>
        <span className="font-semibold">{r.counts.verified} of {r.counts.total} facts</span> were found word for word on the page{r.counts.rejected ? `; ${r.counts.rejected} AI proposals were rejected` : ''}. {r.source === 'fallback' ? 'The AI was not available, so nothing could be verified; possible values are shown for you to check.' : 'ToolStack code checks every quote, not the AI.'}
      </div>
      <div className="mt-3 border-b border-slate-200">
        <FactRow k="Name" f={l.name} />
        <FactRow k="Starting price" f={l.startingMonthlyPrice} show={v => `$${v} a month`} />
        <FactRow k="Free plan" f={l.freePlan} show={v => (v ? 'Yes' : 'No')} />
        {l.integrations.length > 0 && <div className="border-t border-slate-200 py-3 text-sm"><p className="font-semibold text-slate-900">Works with</p><div className="mt-2 flex flex-wrap gap-1.5">{l.integrations.map((f, i) => <span key={i} className={`chip ring-1 ring-inset ${f.verified ? 'bg-brand-50 text-brand-800 ring-brand-200' : 'bg-amber-50 text-amber-800 ring-amber-200'}`} title={f.quote ?? 'Not Verified'}>{f.verified ? f.value : f.suggestion ?? f.rejected ?? 'Not Verified'}{!f.verified && ' (Not Verified)'}</span>)}</div></div>}
        <FactRow k="Your data" f={l.privacy} />
        <FactRow k="Cancelling" f={l.cancellation} />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {saved ? <span className="btn-ghost pointer-events-none"><Icon name="check" />Added to your tools</span> : <button onClick={() => { addDraft(r.draft); onDone?.() }} className="btn-primary">Add to my tools</button>}
        <p className="w-full text-xs text-slate-500">Added tools can be browsed and compared. They are not used in your recommended stack until their facts are reviewed by the ToolStack team.</p>
      </div>
    </div>
  )
}

export default function Tools() {
  const { tools, ranked, profile, compare, toggleCompare, run, busy, error, clearError, messages, drafts, removeDraft } = useStore()
  const [q, setQ] = useState('')
  const [problem, setProblem] = useState<string>('')
  const [open, setOpen] = useState<Tool | null>(null)
  const [url, setUrl] = useState('')
  const [showResearch, setShowResearch] = useState(false)
  const score = (id: string) => ranked.find(r => r.tool.id === id)?.score
  const list = useMemo(() => {
    const x = tools.filter(t => (!problem || t.solves.includes(problem)) && (!q || `${t.name} ${t.vendor} ${t.category} ${t.features.join(' ')}`.toLowerCase().includes(q.toLowerCase())))
    return profile ? [...x].sort((a, b) => (score(b.id) ?? -1) - (score(a.id) ?? -1)) : x
  }, [tools, q, problem, profile, ranked]) // eslint-disable-line react-hooks/exhaustive-deps
  const research = [...messages].reverse().find(m => m.research)?.research ?? null
  const check = async () => {
    const u = url.trim()
    if (!/^https?:\/\/\S+\.\S+/.test(u)) return
    const r = await run('research', `Please research this tool: ${u}`)
    if (r?.research) setShowResearch(true)
  }

  return (
    <Wrap className="py-10">
      <p className="eyebrow">Browse</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink-900">AI tools for small businesses</h1>
      <p className="mt-2 max-w-2xl text-slate-600">Every tool has a label with its price, what it connects to, how it handles your data and how to cancel. Anything we could not confirm says Not Verified.{profile && ' Sorted by how well each fits your business.'}</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><label htmlFor="q" className="sr-only">Search tools</label><input id="q" className="input pl-10" placeholder="Search tools, like phone, invoices or Canva" value={q} onChange={e => setQ(e.target.value)} /></div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by challenge">
        <button onClick={() => setProblem('')} aria-pressed={!problem} className={`chip cursor-pointer px-3 py-1.5 ${!problem ? 'bg-ink-900 text-white' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'}`}>All</button>
        {PROBLEMS.map(p => <button key={p.id} onClick={() => setProblem(problem === p.id ? '' : p.id)} aria-pressed={problem === p.id} className={`chip cursor-pointer px-3 py-1.5 ${problem === p.id ? 'bg-ink-900 text-white' : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'}`}>{p.label}</button>)}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map(t => {
          const sc = score(t.id), on = compare.includes(t.id)
          return (
            <article key={t.id} className="card flex flex-col p-5">
              <div className="flex items-start gap-3">
                <ToolMark tool={t} />
                <div className="min-w-0 flex-1"><h2 className="font-semibold text-ink-900">{t.name}</h2><p className="text-sm text-slate-500">{t.category}</p></div>
                {sc !== undefined && <span className="chip bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200" title="Score for your business, out of 100">{sc}</span>}
                {t.draft && <NotVerified label="Added by you" />}
              </div>
              <p className="mt-3 text-sm"><Price tool={t} /></p>
              <div className="mt-2 flex flex-wrap gap-1">{t.solves.map(s => <span key={s} className="chip bg-slate-100 text-slate-600">{problemLabel(s)}</span>)}</div>
              <div className="mt-auto flex gap-2 pt-4">
                <button onClick={() => setOpen(t)} className="btn-ghost btn-sm">View label</button>
                <button onClick={() => toggleCompare(t.id)} aria-pressed={on} className={`btn-sm btn ${on ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-300' : 'btn-quiet'}`}>{on ? <><Icon name="check" className="h-3.5 w-3.5" />Comparing</> : <><Icon name="plus" className="h-3.5 w-3.5" />Compare</>}</button>
                {t.draft && <button onClick={() => removeDraft(t.id)} className="btn-quiet btn-sm ml-auto" aria-label={`Remove ${t.name}`}><Icon name="trash" className="h-3.5 w-3.5" /></button>}
              </div>
            </article>
          )
        })}
        {list.length === 0 && <p className="text-slate-500">No tools match. Try another word, or check a tool by its website below.</p>}
      </div>

      <section className="mt-12 card p-6" aria-labelledby="research">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700"><Icon name="link" className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 id="research" className="text-lg font-semibold text-ink-900">Considering a tool that is not listed?</h2>
            <p className="mt-1 text-sm text-slate-600">Paste its pricing page. The advisor reads it and drafts a label; ToolStack keeps a fact only if its exact words are on the page.</p>
            {error && <div className="mt-3"><ErrorBanner message={error} onClose={clearError} /></div>}
            <form className="mt-4 flex flex-col gap-2 sm:flex-row" onSubmit={e => { e.preventDefault(); check() }}>
              <label htmlFor="url" className="sr-only">Vendor web address</label>
              <input id="url" type="url" className="input" placeholder="https://vendor.com/pricing" value={url} onChange={e => setUrl(e.target.value)} />
              <button className="btn-dark shrink-0" disabled={!!busy || !/^https?:\/\/\S+\.\S+/.test(url.trim())}>Check this tool</button>
            </form>
            {busy?.intent === 'research' && <div className="mt-4"><LiveSteps status={busy.status} steps={busy.steps} /></div>}
            {!busy && research && <button onClick={() => setShowResearch(true)} className="btn-ghost btn-sm mt-3">Review the last label: {research.draft.name}</button>}
            {drafts.length > 0 && <p className="mt-3 text-sm text-slate-600">You added: {drafts.map(d => d.name).join(', ')}.</p>}
          </div>
        </div>
      </section>

      {compare.length > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-30 mx-auto flex w-fit items-center gap-3 rounded-2xl bg-ink-900 py-2 pl-4 pr-2 text-sm text-white shadow-lift no-print">
          <span>{compare.length} selected</span>
          <a href="#/compare" className="btn bg-white px-3 py-1.5 text-ink-900 hover:bg-slate-100">Compare<Icon name="arrow" className="h-3.5 w-3.5" /></a>
        </div>
      )}
      {open && <Drawer title="Tool label" onClose={() => setOpen(null)}><ToolLabel tool={open} /></Drawer>}
      {showResearch && research && <Drawer title="Vendor research" onClose={() => setShowResearch(false)}><ResearchReview r={research} onDone={() => setShowResearch(false)} /></Drawer>}
    </Wrap>
  )
}
