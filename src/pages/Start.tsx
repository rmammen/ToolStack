import { useEffect, useRef, useState } from 'react'
import { EXAMPLES } from '../lib/api'
import { useStore } from '../lib/store'
import { LiveSteps } from '../components/Agent'
import { ErrorBanner, Icon, Wrap } from '../components/ui'

const PLACEHOLDER = 'For example: "I run a 6-person coffee shop. We use Square and Instagram. During the morning rush we miss phone calls, and I spend about 4 hours a week on social posts and 3 on bookkeeping."'

export default function Start() {
  const { run, busy, error, clearError, messages, profile } = useStore()
  const [text, setText] = useState('')
  const [budget, setBudget] = useState('')
  const [answer, setAnswer] = useState('')
  const [rewrite, setRewrite] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const last = messages.at(-1)
  // A follow-up question from the advisor, waiting for the owner's answer.
  const pending = !busy && !rewrite && last?.role === 'advisor' && last.question ? last.question : null

  // "#/start?example=coffee" fills in an example, also when the page is already open.
  useEffect(() => {
    const load = (first: boolean) => {
      const ex = new URLSearchParams(location.hash.split('?')[1] ?? '').get('example')
      const e = EXAMPLES.find(x => x.id === ex)
      if (e) { setText(e.text); setBudget(e.budget); setRewrite(true) }
      else if (first) box.current?.focus()
    }
    load(true)
    const on = () => load(false)
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on)
  }, [])

  const go = (r: Awaited<ReturnType<typeof run>>) => { if (r?.picks || (r?.profile && !r.question)) location.hash = '#/plan' }
  const submit = async () => {
    if (text.trim().length < 15 || busy) return
    setRewrite(false)
    go(await run('describe', text.trim(), { budget: budget === '' ? null : Number(budget), fresh: true }))
  }
  const reply = async (a: string) => { if (!a.trim() || busy) return; setAnswer(''); go(await run('describe', a.trim(), { budget: budget === '' ? null : Number(budget) })) }

  return (
    <Wrap className="py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow">Step 1</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">Tell us about your business</h1>
        <p className="mt-3 text-lg text-slate-600">What you do, the software you use, and what eats up your week. Plain words are perfect.</p>

        {error && <div className="mt-6"><ErrorBanner message={error} onClose={clearError} /></div>}

        {busy ? <div className="mt-8"><LiveSteps status={busy.status} steps={busy.steps} /></div>
        : pending ? (
          <div className="mt-8 card p-6 fade">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700"><Icon name="chat" className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-violet-800">One quick question</p>
                <p className="mt-1 text-lg font-medium text-slate-900">{pending.question}</p>
                {pending.options.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{pending.options.map(o => <button key={o} onClick={() => reply(o)} className="btn-ghost btn-sm">{o}</button>)}</div>}
                <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); reply(answer) }}>
                  <label htmlFor="answer" className="sr-only">Your answer</label>
                  <input id="answer" className="input" placeholder="Or type your answer" value={answer} onChange={e => setAnswer(e.target.value)} autoFocus />
                  <button className="btn-primary shrink-0" disabled={!answer.trim()}>Send</button>
                </form>
                <button type="button" onClick={() => { setText(messages.find(m => m.role === 'owner')?.text ?? ''); setRewrite(true) }} className="mt-4 text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800">Rewrite my description instead</button>
              </div>
            </div>
          </div>
        ) : (
          <form className="mt-8 card p-5 sm:p-6" onSubmit={e => { e.preventDefault(); submit() }}>
            <label htmlFor="desc" className="label">Your business and a typical week</label>
            <textarea id="desc" ref={box} className="input mt-2 min-h-[170px] resize-y leading-relaxed" placeholder={PLACEHOLDER} value={text} onChange={e => setText(e.target.value)} maxLength={5000} />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-500">Try an example:</span>
              {EXAMPLES.map(e => <button type="button" key={e.id} onClick={() => { setText(e.text); setBudget(e.budget) }} className="chip cursor-pointer bg-slate-100 px-3 py-1 text-slate-700 hover:bg-slate-200">{e.label}</button>)}
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <label htmlFor="budget" className="label">Monthly budget for new tools <span className="font-normal text-slate-500">(optional)</span></label>
                <div className="relative mt-2 max-w-[220px]">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                  <input id="budget" inputMode="numeric" className="input pl-7" placeholder="Not sure" value={budget} onChange={e => setBudget(e.target.value.replace(/[^\d]/g, '').slice(0, 6))} />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">Leave it blank if you are not sure. We never guess a budget for you.</p>
              </div>
              <button className="btn-primary btn-lg" disabled={text.trim().length < 15}>Build my AI plan<Icon name="arrow" /></button>
            </div>
          </form>
        )}

        {!busy && profile && !pending && <p className="mt-4 text-center text-sm text-slate-500">You already have a plan. Building a new one replaces it. <a href="#/plan" className="font-medium text-brand-700 underline">Back to my plan</a></p>}

        <div className="mt-8 grid gap-3 text-sm text-slate-600 sm:grid-cols-3">
          {[['shield', 'Leave out passwords, card numbers and customer details.'], ['spark', 'An AI advisor reads it and picks the right checks to run.'], ['check', 'Your answers stay in this browser. Nothing is stored on our server.']].map(([i, t]) => (
            <div key={t} className="flex gap-2"><Icon name={i as 'shield'} className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />{t}</div>
          ))}
        </div>
      </div>
    </Wrap>
  )
}
