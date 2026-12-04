import { useState } from 'react'
import { PROBLEMS, SCORE_PARTS, alternatives, connects, problemLabel, summarize, type Scored, type Tool } from '../lib/engine'
import { useStore } from '../lib/store'
import { AdvisorChat, DecisionTrace, LiveSteps } from '../components/Agent'
import { ResearchReview } from './Tools'
import { Drawer, Empty, ErrorBanner, Icon, NotVerified, Price, ScoreBars, ScoreGuide, ScoreRing, SourceBadge, ToolLabel, ToolMark, Wrap } from '../components/ui'

// Plain-English reasons for a pick, straight from the score breakdown.
function reasons(s: Scored, software: string[]) {
  const out: string[] = []
  const fit = s.breakdown.find(b => b.key === 'fit')!
  if (fit.reason.startsWith('Helps with')) out.push(fit.reason)
  const links = software.filter(x => connects(s.tool, x))
  if (links.length) out.push(`Connects to ${links.join(', ')}, which you already use`)
  if (s.tool.setup <= 2) out.push('Quick to set up (our estimate)')
  if (s.tool.pricing.startingMonthly === 0) out.push('Has a free plan to start')
  return out.slice(0, 3)
}

function ToolCard({ s, problem, onDetails, onSwap, onCompare, onRemove }: { s: Scored; problem: string; onDetails: () => void; onSwap: () => void; onCompare: () => void; onRemove: () => void }) {
  const { profile } = useStore()
  const sw = profile!.software
  return (
    <article className="card p-5 fade">
      <div className="flex items-start gap-4">
        <ToolMark tool={s.tool} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">{problemLabel(problem)}</p>
          <h3 className="mt-0.5 text-lg font-semibold text-ink-900">{s.tool.name}</h3>
          <p className="text-sm text-slate-500">{s.tool.category}</p>
        </div>
        <ScoreRing score={s.score} />
      </div>
      <ul className="mt-4 space-y-1.5 text-sm text-slate-700">
        {reasons(s, sw).map(r => <li key={r} className="flex gap-2"><Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{r}</li>)}
      </ul>
      <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-slate-500">Cost</dt><dd className="mt-0.5"><Price tool={s.tool} /></dd></div>
        <div><dt className="text-xs text-slate-500">Works with your software</dt><dd className="mt-0.5">{sw.length === 0 ? <span className="text-slate-500">You listed none</span> : sw.some(x => connects(s.tool, x)) ? <span className="font-medium text-brand-800">{sw.filter(x => connects(s.tool, x)).join(', ')}</span> : <NotVerified label="No listed connection" />}</dd></div>
        <div><dt className="text-xs text-slate-500">Your data</dt><dd className="mt-0.5">{s.tool.privacy.summary ? <button onClick={onDetails} className="text-left text-brand-700 underline underline-offset-2">Privacy terms on file</button> : <NotVerified />}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={onDetails} className="btn-ghost btn-sm">Details and score</button>
        <button onClick={onSwap} className="btn-ghost btn-sm"><Icon name="swap" className="h-3.5 w-3.5" />Swap</button>
        <button onClick={onCompare} className="btn-ghost btn-sm"><Icon name="list" className="h-3.5 w-3.5" />Compare options</button>
        <button onClick={onRemove} className="btn-quiet btn-sm ml-auto" aria-label={`Remove ${s.tool.name}`}><Icon name="trash" className="h-3.5 w-3.5" />Remove</button>
      </div>
    </article>
  )
}

function SwapPanel({ problem, current, onClose }: { problem: string; current?: string; onClose: () => void }) {
  const { ranked, swap, profile } = useStore()
  const opts = alternatives(ranked, problem, undefined, 6)
  return (
    <Drawer title={`Tools for ${problemLabel(problem).toLowerCase()}`} onClose={onClose}>
      <p className="text-sm text-slate-600">Ranked for {profile!.businessName} by the same scoring rules. Pick one to use in your plan.</p>
      {opts.length === 0 ? <p className="mt-4 text-sm text-slate-600">No tool in our catalog covers this yet. <a className="underline" href="#/tools">Add a tool by its website</a>.</p> : (
        <ul className="mt-4 space-y-3">
          {opts.map(s => (
            <li key={s.tool.id} className={`rounded-2xl border p-4 ${s.tool.id === current ? 'border-brand-500 bg-brand-50/50' : 'border-slate-200'}`}>
              <div className="flex items-center gap-3">
                <ToolMark tool={s.tool} size="sm" />
                <div className="min-w-0 flex-1"><p className="font-semibold text-slate-900">{s.tool.name}</p><p className="text-sm"><Price tool={s.tool} /></p></div>
                <ScoreRing score={s.score} size={44} />
              </div>
              <p className="mt-2 text-xs text-slate-500">{s.breakdown.map(b => `${b.label} ${b.points}/${b.max}`).join(' · ')}</p>
              {s.tool.id === current ? <p className="mt-3 text-sm font-medium text-brand-800">In your plan</p> : <button onClick={() => { swap(problem, s.tool.id); onClose() }} className="btn-primary btn-sm mt-3">Use {s.tool.name.split(' (')[0]}</button>}
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  )
}

function DetailsPanel({ s, onClose }: { s: Scored; onClose: () => void }) {
  return (
    <Drawer title={s.tool.name} onClose={onClose}>
      <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
        <ScoreRing score={s.score} size={64} />
        <div><p className="font-semibold text-slate-900">Score for your business</p><p className="text-sm text-slate-600">Out of 100, from fixed rules. The AI cannot change it.</p></div>
      </div>
      <div className="mt-4"><ScoreBars s={s} /></div>
      <details className="mt-3 text-xs text-slate-500"><summary className="cursor-pointer font-medium text-brand-700">How the score works</summary><ul className="mt-2 space-y-1">{SCORE_PARTS.map(p => <li key={p.key}><span className="font-semibold text-slate-700">{p.label} ({p.max}):</span> {p.text}</li>)}</ul></details>
      <hr className="my-5 border-slate-200" />
      <ToolLabel tool={s.tool} />
    </Drawer>
  )
}

export default function Plan() {
  const store = useStore()
  const { profile, intake, picks, ranked, setProfile, remove, approval, approve, run, busy, error, clearError, messages, setCompare, lastRun, edited } = store
  const [panel, setPanel] = useState<{ kind: 'swap'; problem: string; current?: string } | { kind: 'details'; s: Scored } | { kind: 'trace' } | { kind: 'research' } | { kind: 'score' } | null>(null)
  const [budgetEdit, setBudgetEdit] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  if (!profile) return <Wrap className="py-16"><Empty title="Let's build your plan" text="Describe your business in a few sentences and the advisor will match you with AI tools that fit." action={<a href="#/start" className="btn-primary">Describe my business</a>} /></Wrap>

  const scored = (id: string) => ranked.find(r => r.tool.id === id)
  const tools = picks.map(p => scored(p.toolId)?.tool).filter((t): t is Tool => !!t)
  const sum = summarize(tools, profile)
  const summary = messages.find(m => m.role === 'advisor' && !m.question)
  // The advisor's reply, split into its explanation and its "Next step:" sentence.
  const [whyRaw, nextRaw] = (summary?.text ?? '').split(/Next step:/i)
  const whyText = whyRaw?.trim() ?? ''
  const nextTrim = nextRaw?.trim() ?? ''
  const nextStep = nextTrim ? nextTrim[0].toUpperCase() + nextTrim.slice(1) : 'Look over each tool below, swap any you do not like, then approve your plan.'

  const lastResearch = [...messages].reverse().find(m => m.research)?.research ?? null
  const others = ranked.filter(r => !picks.some(p => p.toolId === r.tool.id) && profile.problems.some(p => r.tool.solves.includes(p))).slice(0, 3)
  const hours = (intake?.tasks ?? []).reduce((n, t) => n + (t.hoursPerWeek ?? 0), 0)
  const compareFor = (problem: string, id: string) => { setCompare([id, ...alternatives(ranked, problem, id, 2).map(s => s.tool.id)]); location.hash = '#/compare' }
  const saveBudget = () => { const n = Number(budgetEdit); if (budgetEdit !== null && budgetEdit !== '' && Number.isFinite(n)) setProfile({ ...profile, budget: n, budgetKnown: true }); setBudgetEdit(null) }
  const doApprove = async () => {
    const a = await approve()
    if (a) { location.hash = '#/pilot'; run('pilot', 'I approved my stack. Please set up my 30-day pilot.', { approval: a }) }
  }
  const budgetPct = profile.budgetKnown !== false && profile.budget > 0 ? Math.min(100, (sum.knownMonthly / profile.budget) * 100) : 0

  return (
    <Wrap className="py-8 sm:py-10">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">Your AI plan</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink-900">{profile.businessName === 'your business' ? 'Your business' : profile.businessName}</h1>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {profile.businessType && <span className="chip bg-white px-3 py-1 text-slate-700 ring-1 ring-inset ring-slate-200 capitalize">{profile.businessType.replace(/_/g, ' ')}</span>}
            {profile.employees > 1 && <span className="chip bg-white px-3 py-1 text-slate-700 ring-1 ring-inset ring-slate-200">{profile.employees} people</span>}
            {profile.software.map(s => <span key={s} className="chip bg-white px-3 py-1 text-slate-700 ring-1 ring-inset ring-slate-200">{s}</span>)}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <button onClick={() => setPanel({ kind: 'trace' })} className="btn-ghost btn-sm"><Icon name="cpu" className="h-3.5 w-3.5" />How ToolStack decided</button>
          <a href="#/start" className="btn-quiet btn-sm">Start over</a>
        </div>
      </div>

      {error && <div className="mt-4"><ErrorBanner message={error} onClose={clearError} /></div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          {summary && (
            <section className="card overflow-hidden" aria-labelledby="summary-title">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-700 text-white"><Icon name="spark" className="h-4 w-4" /></span>
                <h2 id="summary-title" className="font-semibold text-ink-900">ToolStack Advisor summary</h2>
                {summary.source && <span className="ml-auto"><SourceBadge source={summary.source} /></span>}
              </div>
              <div className="p-5">
                <p className="text-lg font-semibold text-ink-900">
                  {picks.length ? `We found ${profile.problems.length} ${profile.problems.length === 1 ? 'area' : 'areas'} where AI can help${profile.businessName ? ` ${profile.businessName}` : ' your business'}, and ${picks.length} ${picks.length === 1 ? 'tool' : 'tools'} to start with.` : 'We could not find a tool that fits yet.'}
                </p>
                {picks.length > 0 && (
                  <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {picks.map(p => { const sc = scored(p.toolId); if (!sc) return null; return (
                      <li key={p.toolId} className="flex items-center gap-3 px-4 py-3">
                        <ToolMark tool={sc.tool} size="sm" />
                        <div className="min-w-0 flex-1"><p className="text-xs text-slate-500">{problemLabel(p.problem)}</p><p className="font-semibold text-slate-900">{sc.tool.name.split(' (')[0]}</p></div>
                        <span className="hidden text-sm sm:block"><Price tool={sc.tool} /></span>
                        <span className="chip bg-slate-100 text-slate-700 tabular-nums">{sc.score}/100</span>
                      </li>
                    ) })}
                  </ul>
                )}
                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Known cost to start</dt><dd className="mt-0.5 font-semibold text-slate-900">${sum.knownMonthly} a month{profile.budgetKnown !== false ? <span className={`font-normal ${sum.overBudget ? 'text-amber-700' : 'text-slate-500'}`}> · {sum.overBudget ? 'over' : 'within'} your ${profile.budget} budget</span> : null}</dd></div>
                  <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">Prices to confirm</dt><dd className="mt-0.5 font-semibold text-slate-900">{sum.unknownPrice.length ? sum.unknownPrice.map(n => n.split(' (')[0]).join(', ') : 'None'}</dd></div>
                </dl>
                {summary.source !== 'rules' && whyText && <p className="mt-4 text-[15px] leading-relaxed text-slate-700">{whyText}</p>}
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4">
                  <Icon name="arrow" className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
                  <div><p className="text-sm font-semibold text-brand-900">Your next step</p><p className="text-sm text-brand-900/80">{nextStep}</p></div>
                </div>
                {edited ? <p className="mt-3 text-xs text-slate-500">You changed your plan after this summary was written. Everything above is up to date.</p> : lastRun?.note && lastRun.source !== 'ai' && <p className="mt-3 text-xs text-slate-500">{lastRun.note}</p>}
              </div>
            </section>
          )}

          <section className="card p-5" aria-labelledby="challenges">
            <div className="flex items-center justify-between gap-3">
              <h2 id="challenges" className="text-lg font-semibold text-ink-900">Your challenges</h2>
              {hours > 0 && <span className="chip bg-accent-50 text-accent-700 ring-1 ring-inset ring-accent-200"><Icon name="clock" className="h-3 w-3" />About {hours} hours a week</span>}
            </div>
            <p className="mt-1 text-sm text-slate-500">Biggest first. Remove one or add one and your stack updates instantly.</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {profile.problems.map(p => {
                const t = intake?.tasks.find(x => x.problemId === p)
                return (
                  <li key={p} className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1.5 pl-3 pr-1.5 text-sm">
                    <span className="font-medium text-slate-800">{problemLabel(p)}</span>
                    {t?.hoursPerWeek != null && <span className="text-slate-500">· {t.hoursPerWeek} h/wk{t.hoursAreEstimate ? ' (estimate)' : ''}</span>}
                    {profile.problems.length > 1 && <button onClick={() => setProfile({ ...profile, problems: profile.problems.filter(x => x !== p) })} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={`Remove ${problemLabel(p)}`}><Icon name="x" className="h-3.5 w-3.5" /></button>}
                  </li>
                )
              })}
              <li>{adding ? (
                <select autoFocus className="input py-1.5 text-sm" defaultValue="" onBlur={() => setAdding(false)} onChange={e => { if (e.target.value) setProfile({ ...profile, problems: [...profile.problems, e.target.value] }); setAdding(false) }} aria-label="Add a challenge">
                  <option value="" disabled>Choose a challenge</option>
                  {PROBLEMS.filter(p => !profile.problems.includes(p.id)).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              ) : <button onClick={() => setAdding(true)} className="btn-quiet btn-sm h-full border border-dashed border-slate-300"><Icon name="plus" className="h-3.5 w-3.5" />Add</button>}</li>
            </ul>
            {intake && intake.assumptions.length > 0 && (
              <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium text-brand-700">What the advisor assumed ({intake.assumptions.length})</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">{intake.assumptions.map(a => <li key={a}>{a}</li>)}</ul>
                <p className="mt-2 text-xs text-slate-500">Something wrong? Edit your challenges above or ask the advisor.</p>
              </details>
            )}
          </section>

          <section aria-labelledby="stack">
            <div className="flex items-end justify-between gap-3">
              <div><h2 id="stack" className="text-lg font-semibold text-ink-900">Your recommended stack</h2><p className="text-sm text-slate-500">One tool per challenge, picked to fit your budget and software. <button onClick={() => setPanel({ kind: 'score' })} className="font-medium text-brand-700 underline underline-offset-2">What does the score mean?</button></p></div>
            </div>
            <div className="mt-4 space-y-4">
              {picks.map(p => { const s = scored(p.toolId); return s && (
                <ToolCard key={p.toolId} s={s} problem={p.problem} onDetails={() => setPanel({ kind: 'details', s })} onSwap={() => setPanel({ kind: 'swap', problem: p.problem, current: p.toolId })} onCompare={() => compareFor(p.problem, p.toolId)} onRemove={() => remove(p.toolId)} />
              ) })}
              {sum.uncovered.map(p => (
                <div key={p} className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-4 text-sm">
                  <span className="text-slate-700"><span className="font-semibold">{problemLabel(p)}</span>: no tool in your stack yet{alternatives(ranked, p).length === 0 ? ', and none in our catalog covers it' : ''}.</span>
                  {alternatives(ranked, p).length > 0 && <button onClick={() => setPanel({ kind: 'swap', problem: p })} className="btn-ghost btn-sm ml-auto">Pick a tool</button>}
                </div>
              ))}
            </div>
          </section>

          {others.length > 0 && (
            <section aria-labelledby="others">
              <h2 id="others" className="text-lg font-semibold text-ink-900">Also worth a look</h2>
              <p className="text-sm text-slate-500">Other tools that cover your challenges. A higher score can mean a tool covers several challenges at once; your stack picks the best tool for each one.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {others.map(s => (
                  <button key={s.tool.id} onClick={() => setPanel({ kind: 'details', s })} className="card flex items-center gap-3 p-4 text-left transition hover:shadow-lift">
                    <ToolMark tool={s.tool} size="sm" />
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">{s.tool.name.split(' (')[0]}</p><p className="truncate text-xs text-slate-500">{s.tool.solves.filter(x => profile.problems.includes(x)).map(problemLabel).join(', ')}</p></div>
                    <span className="text-sm font-bold tabular-nums text-slate-700">{s.score}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <section className="card p-5" aria-labelledby="cost">
            <h2 id="cost" className="font-semibold text-ink-900">Monthly cost</h2>
            <p className="mt-2 text-3xl font-bold tracking-tight text-ink-900 tabular-nums">${sum.knownMonthly}<span className="text-base font-medium text-slate-500"> /month to start</span></p>
            {profile.budgetKnown !== false ? (
              <>
                <div className="mt-3 h-2 rounded-full bg-slate-100"><div className={`h-full rounded-full ${sum.overBudget ? 'bg-red-500' : 'bg-brand-500'}`} style={{ width: `${budgetPct}%` }} /></div>
                <p className={`mt-2 text-sm ${sum.overBudget ? 'font-medium text-red-700' : 'text-slate-600'}`}>{sum.overBudget ? `Over your $${profile.budget} budget. Swap or remove a tool.` : `Within your $${profile.budget} budget`} <button onClick={() => setBudgetEdit(String(profile.budget))} className="ml-1 text-brand-700 underline">Change</button></p>
              </>
            ) : budgetEdit === null && <p className="mt-2 text-sm text-slate-600">No budget set, so we did not limit the cost. <button onClick={() => setBudgetEdit('')} className="text-brand-700 underline">Set a budget</button></p>}
            {budgetEdit !== null && (
              <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); saveBudget() }}>
                <label htmlFor="b" className="sr-only">Monthly budget in dollars</label>
                <input id="b" autoFocus inputMode="numeric" className="input py-2" placeholder="e.g. 100" value={budgetEdit} onChange={e => setBudgetEdit(e.target.value.replace(/[^\d]/g, '').slice(0, 6))} />
                <button className="btn-primary btn-sm">Save</button>
              </form>
            )}
            {sum.unknownPrice.length > 0 && <p className="mt-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">Price Not Verified for {sum.unknownPrice.join(', ')}. Not included in the total. Check before you buy.</p>}
            <button onClick={approval ? () => (location.hash = '#/pilot') : doApprove} disabled={!picks.length || !!busy} className="btn-primary mt-5 w-full py-3 text-base">{approval ? <><Icon name="check" />Approved. View pilot</> : <>Approve and start my pilot<Icon name="arrow" /></>}</button>
            <p className="mt-2 text-center text-xs text-slate-500">{approval ? `Approved ${new Date(approval.approvedAt).toLocaleDateString()}` : 'Nothing is bought. You get a 30-day plan to test each tool.'}</p>
          </section>

          <section className="card p-5" aria-labelledby="advisor">
            <div className="flex items-center gap-2"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-600 text-white"><Icon name="chat" className="h-4 w-4" /></span><h2 id="advisor" className="font-semibold text-ink-900">Ask the advisor</h2></div>
            <div className="mt-3"><AdvisorChat compact onCompare={() => (location.hash = '#/compare')} onResearch={() => setPanel({ kind: 'research' })} /></div>
          </section>
        </aside>
      </div>

      {busy && busy.intent === 'describe' && <div className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-lg"><LiveSteps status={busy.status} steps={busy.steps} /></div>}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur lg:hidden no-print">
        <div className="flex items-center gap-3"><div className="text-sm"><p className="font-semibold tabular-nums text-ink-900">${sum.knownMonthly}/mo</p><p className="text-xs text-slate-500">{picks.length} tools</p></div><button onClick={approval ? () => (location.hash = '#/pilot') : doApprove} disabled={!picks.length || !!busy} className="btn-primary ml-auto">{approval ? 'View pilot' : 'Approve stack'}</button></div>
      </div>
      <div className="h-16 lg:hidden" />

      {panel?.kind === 'swap' && <SwapPanel problem={panel.problem} current={panel.current} onClose={() => setPanel(null)} />}
      {panel?.kind === 'details' && <DetailsPanel s={panel.s} onClose={() => setPanel(null)} />}
      {panel?.kind === 'trace' && <DecisionTrace onClose={() => setPanel(null)} />}
      {panel?.kind === 'score' && <Drawer title="What the score means" onClose={() => setPanel(null)}><ScoreGuide compact /></Drawer>}
      {panel?.kind === 'research' && lastResearch && <Drawer title="Vendor research" onClose={() => setPanel(null)}><ResearchReview r={lastResearch} onDone={() => setPanel(null)} /></Drawer>}
    </Wrap>
  )
}
