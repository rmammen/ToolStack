import { useEffect, useState } from 'react'
import { problemLabel, solvesProblem, type Scored } from '../lib/engine'
import { profileKey, runApprove, runRecommend } from '../lib/agents'
import { useStore } from '../lib/store'
import { TracePanel } from './TracePanel'
import { AgentStatus } from './AgentStatus'
import { Icon, ScoreBadge } from './ui'

const money = (n: number) => `$${Math.round(n).toLocaleString()}`

// Proposed stack from the Recommendation Agent, with the human checkpoint: the owner approves it or edits it first.
// The pilot plan is only created after approval.
export function ProposedStack({ onLabel, links }: { onLabel: (s: Scored) => void; links: { a: string; b: string; ok: boolean }[] }) {
  const { profile, ranked, rec, setRec, approval, setApproval, trace, setTrace } = useStore()
  const [state, setState] = useState<{ loading: boolean; error?: string }>({ loading: false })
  const [editing, setEditing] = useState(false)
  const [choice, setChoice] = useState<{ id: string; problem: string }[]>([])
  const key = profile ? profileKey(profile) : ''

  const load = async () => {
    if (!profile) return
    setState({ loading: true })
    try { const r = await runRecommend(profile, trace); setRec(r.result); setTrace(r.trace); setState({ loading: false }) }
    catch (e) { setState({ loading: false, error: (e as Error).message }) }
  }
  // Ask the agent once per profile. The result is saved, so revisiting the page does not call it again.
  useEffect(() => { if (profile && !rec && !state.loading && !state.error) load() }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  const approve = async (ids: string[], edited: boolean) => {
    setState({ loading: true })
    try { const r = await runApprove(ids, edited, trace); setApproval(r.result); setTrace(r.trace); setEditing(false); setState({ loading: false }) }
    catch (e) { setState({ loading: false, error: (e as Error).message }) }
  }
  const scoredOf = (id: string) => ranked.find(r => r.tool.id === id)
  // Swap options: catalog tools that solve the same problem (drafts cannot be approved because the server only accepts catalog ids).
  const optionsFor = (problem: string, current: string) => ranked.filter(r => !r.tool.draft && (r.tool.id === current || (problem ? solvesProblem(r.tool, problem) : true)))

  if (!rec) return (
    <section className="card p-6 mt-6">
      <h2 className="h-section">Proposed stack</h2>
      {state.error ? <><p className="mt-2 text-sm text-red-700" role="alert">{state.error}</p><button className="btn-primary mt-3" onClick={load}>Try again</button></>
        : <div className="mt-3"><AgentStatus message="Recommendation Agent is ranking tools and writing an explanation…" /></div>}
    </section>
  )

  const picks = rec.stack.picks
  const problemId = (label: string) => profile?.problems.find(p => problemLabel(p) === label) ?? ''
  const startEdit = () => { setChoice((approval?.toolIds ?? picks.map(p => p.toolId)).map(id => ({ id, problem: problemId(picks.find(p => p.toolId === id)?.problem ?? '') }))); setEditing(true) }

  // What is shown: the approved tools once approved (including swaps), otherwise the agent's proposal.
  const toPick = (id: string) => {
    const s = scoredOf(id), prob = profile?.problems.find(x => s && solvesProblem(s.tool, x))
    return picks.find(p => p.toolId === id) ?? { toolId: id, problem: prob ? problemLabel(prob) : '', tool: s?.tool.name ?? id, score: s?.score ?? 0, price: s?.tool.pricing.display ?? 'Not Verified', priceVerified: s ? s.tool.pricing.startingMonthly !== null : false }
  }
  const shown = approval ? approval.toolIds.map(toPick) : picks
  const changed = !!approval?.edited
  const knownCost = shown.reduce((n, p) => n + (scoredOf(p.toolId)?.tool.pricing.startingMonthly ?? 0), 0)
  const unverified = shown.filter(p => !p.priceVerified).map(p => p.tool)
  // Tools the engine left out to stay within budget, unless the owner has since added them back.
  const leftOut = (rec.stack.leftOutToStayWithinBudget ?? []).filter(x => !shown.some(s => s.toolId === x.toolId))
  const outText = (list: typeof leftOut) => list.map(x => `${x.tool} for ${x.problem.toLowerCase()}${x.monthly ? ` ($${x.monthly} a month)` : ''}`).join('; ')
  // Swaps the engine made for budget, still shown while the cheaper tool is in the stack.
  const swaps = (rec.stack.swappedToStayWithinBudget ?? []).filter(x => shown.some(s => s.toolId === x.toToolId))
  const swapPrice = (n: number | null) => (n === null ? '' : n === 0 ? ' (free plan)' : ` ($${n} a month)`)
  const swapText = swaps.map(x => `${x.to}${swapPrice(x.toMonthly)} instead of ${x.from}${swapPrice(x.fromMonthly)} for ${x.problem.toLowerCase()}`).join('; ')
  const choiceCost = choice.reduce((n, c) => n + (scoredOf(c.id)?.tool.pricing.startingMonthly ?? 0), 0)
  const budgetKnown = profile?.budgetKnown !== false

  return (
    <>
      <section className="card mt-6">
        <div className="p-6 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="h-section">Proposed stack</h2>
            <p className="mt-1 text-sm text-slate-600">The best match for each problem. Scores and prices come from fixed rules; the agent only explains them.</p>
          </div>
          {approval
            ? <span className="chip bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200"><Icon name="check" className="h-3 w-3" />Approved {new Date(approval.approvedAt).toLocaleDateString()}{approval.edited && ' with your edits'}</span>
            : <span className="chip bg-accent-50 text-accent-800 ring-1 ring-inset ring-accent-200">Waiting for your approval</span>}
        </div>

        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 text-sm text-slate-800">
          <p>{rec.explanation}</p>
          {changed && <p className="mt-1 text-xs text-accent-800">This explanation was written for the original proposal, before your edits.</p>}
          <p className="mt-1 text-xs text-slate-500">{rec.source === 'ai' ? `Written by the Recommendation Agent (Gemini) after ${rec.toolCalls.length} tool ${rec.toolCalls.length === 1 ? 'call' : 'calls'}.` : 'Written from a template because the AI agent was not available.'}</p>
        </div>

        {!editing ? (
          <div className="divide-y divide-slate-200">
            {shown.map(p => {
              const s = scoredOf(p.toolId)
              const rest = p.price.replace(/^Not Verified\.?\s*/, '')
              return (
                <div key={p.toolId} className="p-4 sm:px-6 grid sm:grid-cols-[200px_1fr_auto] gap-2 sm:gap-6 items-center">
                  <p className="text-sm text-slate-500">{p.problem || 'Chosen by you'}</p>
                  <div><p className="font-medium text-navy-900">{p.tool}</p><p className={`text-sm ${p.priceVerified ? 'text-slate-600' : 'text-amber-800'}`}>{p.priceVerified ? p.price : `Price Not Verified${rest ? `. ${rest}` : ''}`}</p></div>
                  <div className="flex items-center gap-3"><ScoreBadge score={p.score} size="sm" />{s && <button className="btn-ghost btn-sm" onClick={() => onLabel(s)}>View label</button>}</div>
                </div>
              )
            })}
            {(swaps.length > 0 || leftOut.length > 0) && (
              <div className="px-6 py-3 bg-amber-50 text-sm text-amber-900 space-y-1" role="note">
                {swaps.length > 0 && <p>Swapped to stay within your ${profile?.budget} budget: {swapText}. You can switch back when you edit.</p>}
                {leftOut.length > 0 && <p>Left out to stay within your ${profile?.budget} budget: {outText(leftOut)}. You can add {leftOut.length === 1 ? 'it' : 'them'} back when you edit.</p>}
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 space-y-3">
            <p className="text-sm text-slate-600">Swap or remove tools, then approve. Your choice is recorded in the trace.</p>
            {choice.map((c, i) => {
              return (
                <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="text-sm text-slate-500 sm:w-48 shrink-0">{c.problem ? problemLabel(c.problem) : 'Any problem'}</span>
                  <select className="input" value={c.id} onChange={e => setChoice(choice.map((x, j) => j === i ? { ...x, id: e.target.value } : x))} aria-label={`Tool for ${c.problem ? problemLabel(c.problem) : 'any problem'}`}>
                    {optionsFor(c.problem, c.id).map(r => <option key={r.tool.id} value={r.tool.id}>{r.tool.name} ({r.score})</option>)}
                  </select>
                  <button className="btn-ghost btn-sm shrink-0" onClick={() => setChoice(choice.filter((_, j) => j !== i))}>Remove</button>
                </div>
              )
            })}
            {(rec.stack.leftOutToStayWithinBudget ?? []).filter(x => !choice.some(c => c.id === x.toolId)).map(x => (
              <div key={x.toolId} className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-md border border-dashed border-amber-300 bg-amber-50 p-2">
                <span className="text-sm text-amber-900 flex-1">Left out for budget: {x.tool} for {x.problem.toLowerCase()}{x.monthly ? ` ($${x.monthly} a month)` : ''}</span>
                <button className="btn-ghost btn-sm shrink-0" onClick={() => setChoice([...choice, { id: x.toolId, problem: problemId(x.problem) }])}>Add it back</button>
              </div>
            ))}
            <p className={`text-sm ${budgetKnown && choiceCost > (profile?.budget ?? 0) ? 'text-red-700' : 'text-slate-600'}`}>Known cost of this stack: ${choiceCost} a month{budgetKnown && choiceCost > (profile?.budget ?? 0) ? `, over your $${profile?.budget} budget` : ''}.</p>
            <div className="flex flex-wrap gap-2 pt-2">
              <button className="btn-primary" disabled={!choice.length || state.loading} onClick={() => approve(choice.map(c => c.id), true)}>Approve my edited stack</button>
              <button className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </div>
        )}

        {links.length > 0 && !editing && !changed && (
          <div className="px-6 py-4 border-t border-slate-200 text-sm">
            <p className="font-medium text-navy-900">Do these tools connect to each other?</p>
            <ul className="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-1 text-slate-600">{links.map(l => <li key={l.a + l.b} className="flex items-center gap-2"><Icon name={l.ok ? 'check' : 'x'} className={`h-4 w-4 ${l.ok ? 'text-brand-700' : 'text-slate-400'}`} />{l.a} and {l.b}: {l.ok ? 'listed integration' : 'no listed integration'}</li>)}</ul>
          </div>
        )}

        <div className="px-6 py-4 border-t border-slate-200">
          <p className="text-sm text-slate-700">Known starting cost: <span className="font-semibold">{money(knownCost)} a month</span>. Budget: {rec.stack.budget}.{unverified.length > 0 && <span className="text-amber-800"> Price Not Verified for {unverified.join(', ')}.</span>}</p>
          {state.loading && <div className="mt-2"><AgentStatus message="Recording your approval in the trace…" /></div>}
          {state.error && <p className="mt-2 text-sm text-red-700" role="alert">{state.error}</p>}
          {!editing && <div className="mt-3 flex flex-wrap gap-2">
            {approval
              ? <><a href="#/pilot" className="btn-primary">Create my 30-day pilot plan</a><button className="btn-ghost" onClick={startEdit}>Change my stack</button></>
              : <><button className="btn-primary" disabled={state.loading || !picks.length} onClick={() => approve(picks.map(p => p.toolId), false)}>{state.loading ? 'Saving...' : 'Approve this stack'}</button><button className="btn-ghost" disabled={!picks.length} onClick={startEdit}>Edit before approving</button></>}
            <a href="#/compare" className="btn-ghost">Compare tools</a>
          </div>}
          {!approval && <p className="mt-2 text-xs text-slate-500">Nothing is bought or set up for you. Approving only unlocks your pilot plan.</p>}
        </div>
      </section>
      <div className="mt-6"><TracePanel trace={trace} /></div>
    </>
  )
}
