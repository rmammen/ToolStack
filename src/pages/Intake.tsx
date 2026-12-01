import { useRef, useState } from 'react'
import { problemLabel, typeLabel } from '../lib/engine'
import { EXAMPLE, runIntake, type IntakeResult } from '../lib/agents'
import { useStore } from '../lib/store'
import { DataSafety } from '../lib/privacy'
import { TracePanel } from '../components/TracePanel'
import { AgentStatus } from '../components/AgentStatus'
import { PageHeader, Wrap } from '../components/ui'

const PLACEHOLDER = 'For example: I run a two-person landscaping business. We use Google Sheets and Gmail. I lose about 5 hours a week writing invoices and chasing payments, and customers text me at night to book visits.'

export default function Intake() {
  const { setProfile, trace, setTrace } = useStore()
  const [text, setText] = useState('')
  const [budget, setBudget] = useState('')
  const [state, setState] = useState<{ loading: boolean; error?: string }>({ loading: false })
  const [result, setResult] = useState<IntakeResult | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  const budgetNum = budget.trim() === '' ? null : Number(budget)
  const budgetError = budgetNum !== null && (!Number.isFinite(budgetNum) || budgetNum < 0) ? 'Enter a dollar amount, or leave it blank.' : ''
  const submit = async () => {
    if (text.trim().length < 20) return setState({ loading: false, error: 'Tell us a bit more: a sentence or two about your business and what takes up your time.' })
    if (budgetError) return
    setState({ loading: true })
    try {
      const r = await runIntake(text.trim(), budgetNum)
      setResult(r.result); setTrace(r.trace); setState({ loading: false })
    } catch (e) { setState({ loading: false, error: (e as Error).message }) }
  }
  const accept = () => { if (result) { setProfile(result.profile); location.hash = '#/results' } }
  const p = result?.profile

  return (
    <>
      <PageHeader step="Step 1 of 4" title="Tell us about your business">Describe your business and a typical week in your own words. The Intake Agent turns it into a profile you can check before we recommend anything.</PageHeader>
      <Wrap>
        <div className="grid lg:grid-cols-[1.3fr_1fr] gap-6 items-start">
          <div className="space-y-6">
            <section className="card p-5 space-y-4">
              <label className="block">
                <span className="label">Your business and a typical week</span>
                <span className="block text-xs text-slate-500 mt-0.5">What do you do, who works with you, what software you use, and what takes up too much time.</span>
                <textarea ref={box} className="input mt-2 min-h-48" value={text} onChange={e => setText(e.target.value)} placeholder={PLACEHOLDER} maxLength={5000} />
              </label>
              <label className="block max-w-xs">
                <span className="label">Monthly budget for AI tools <span className="font-normal text-slate-500">Optional</span></span>
                <div className="mt-1.5 flex items-center gap-2"><span className="text-slate-500">$</span><input className="input" inputMode="decimal" value={budget} onChange={e => setBudget(e.target.value)} placeholder="Leave blank if unsure" aria-label="Monthly budget in dollars" /></div>
                {budgetError && <span className="mt-1 block text-sm text-red-700">{budgetError}</span>}
              </label>
              {state.loading && <AgentStatus message="Intake Agent is reading your description…" />}
              {state.error && <p className="text-sm text-red-700" role="alert">{state.error}</p>}
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={state.loading} onClick={submit}>{state.loading ? 'Reading your description...' : 'Build my profile'}</button>
                <button className="btn-ghost" disabled={state.loading} onClick={() => { setText(EXAMPLE.text); setBudget(EXAMPLE.budget); setState({ loading: false }) }}>Try an example</button>
              </div>
            </section>

            {result && p && (
              <section className="card p-5 fade" aria-live="polite">
                <h2 className="h-section">Here is what we understood</h2>
                <p className="mt-1 text-sm text-slate-600">Check this before we recommend tools. If something is wrong, edit your description and build the profile again.</p>
                <dl className="mt-4 grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div><dt className="text-slate-500">Business</dt><dd className="font-medium text-navy-900">{p.businessName}</dd></div>
                  <div><dt className="text-slate-500">Type</dt><dd className="font-medium text-navy-900">{p.businessType ? typeLabel(p.businessType) : 'Not recognized'}</dd></div>
                  <div><dt className="text-slate-500">Team size</dt><dd className="font-medium text-navy-900">{result.employeesStated ? p.employees : 'Not stated'}</dd></div>
                  <div><dt className="text-slate-500">Monthly budget</dt><dd className="font-medium text-navy-900">{p.budgetKnown ? `$${p.budget}` : 'Not given. We will not guess one.'}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-slate-500">Software you use</dt><dd className="font-medium text-navy-900">{p.software.join(', ') || 'None mentioned'}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-slate-500">Problems to solve, biggest first</dt><dd>{p.problems.length ? <ol className="mt-1 list-decimal pl-5 font-medium text-navy-900">{p.problems.map(x => <li key={x}>{problemLabel(x)}</li>)}</ol> : <span className="text-amber-800">None found. Add more detail about what takes up your time.</span>}</dd></div>
                </dl>
                {result.tasks.length > 0 && (
                  <table className="mt-4 w-full text-sm">
                    <caption className="text-left font-medium text-navy-900 pb-1">Tasks from your week</caption>
                    <thead className="text-left text-xs text-slate-500"><tr><th className="py-1 font-medium">Task</th><th className="py-1 font-medium w-32">Hours a week</th></tr></thead>
                    <tbody>{result.tasks.map((t, i) => <tr key={i} className="border-t border-slate-200 align-top"><td className="py-2 pr-3 text-slate-700">{t.task}</td><td className="py-2 tabular-nums">{t.hoursPerWeek === null ? <span className="text-slate-500">Not stated</span> : t.hoursAreEstimate ? <span className="text-amber-800">About {t.hoursPerWeek} (estimate)</span> : t.hoursPerWeek}</td></tr>)}</tbody>
                  </table>
                )}
                {result.assumptions.length > 0 && (
                  <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
                    <p className="font-medium text-amber-900">Assumptions to check</p>
                    <ul className="mt-1 list-disc pl-5 text-amber-900 space-y-0.5">{result.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul>
                  </div>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  <button className="btn-primary" disabled={!p.problems.length} onClick={accept}>Looks right, show my recommendations</button>
                  <button className="btn-ghost" onClick={() => box.current?.focus()}>Edit my description</button>
                </div>
              </section>
            )}
          </div>

          <div className="space-y-6">
            <TracePanel trace={trace} />
            <DataSafety />
          </div>
        </div>
      </Wrap>
    </>
  )
}
