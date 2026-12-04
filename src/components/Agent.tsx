import { useEffect, useRef, useState } from 'react'
import type { TraceStep } from '../lib/api'
import { useStore } from '../lib/store'
import { Drawer, Icon, SourceBadge } from './ui'

// Live progress while the advisor works: what it is doing now, and each step it has finished.
export function LiveSteps({ status, steps }: { status: string; steps: TraceStep[] }) {
  const [secs, setSecs] = useState(0)
  useEffect(() => { const t = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(t) }, [])
  const done = steps.filter(s => s.type === 'tool')
  return (
    <div className="rounded-2xl border border-brand-200 bg-gradient-to-b from-brand-50 to-white p-5" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white"><Icon name="spark" className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">{status}<span className="dot">...</span></p>
          <p className="text-xs text-slate-500 tabular-nums">{secs}s · usually under 20 seconds</p>
        </div>
      </div>
      {done.length > 0 && (
        <ol className="mt-4 space-y-2">
          {done.map(s => (
            <li key={s.step} className="flex items-start gap-2.5 text-sm fade">
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${s.ok === false ? 'bg-amber-100 text-amber-700' : 'bg-brand-600 text-white'}`}><Icon name={s.ok === false ? 'alert' : 'check'} className="h-3 w-3" /></span>
              <span className="text-slate-800">{s.label}{s.summary && <span className="text-slate-500">: {s.summary}</span>}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

// "How ToolStack decided": the last run's steps, who chose each one, timing and tokens.
export function DecisionTrace({ onClose }: { onClose: () => void }) {
  const { trace, lastRun } = useStore()
  return (
    <Drawer title="How ToolStack decided" onClose={onClose}>
      {!lastRun ? <p className="text-sm text-slate-600">Nothing yet. Describe your business and the steps will show here.</p> : (
        <>
          <div className="rounded-xl bg-slate-50 p-4 text-sm">
            <div className="flex flex-wrap items-center gap-2"><SourceBadge source={lastRun.source} />{lastRun.model && <span className="chip bg-white text-slate-600 ring-1 ring-inset ring-slate-200">{lastRun.model}</span>}</div>
            <p className="mt-2 text-slate-600">{(lastRun.ms / 1000).toFixed(1)} seconds{lastRun.tokens ? ` · ${lastRun.tokens.toLocaleString()} AI tokens` : lastRun.source === 'rules' ? ' · no AI used' : ' · AI token count not reported'}</p>
            {lastRun.note && <p className="mt-2 text-amber-800">{lastRun.note}</p>}
          </div>
          <p className="mt-4 text-sm text-slate-600">The advisor is one AI agent with 12 tools. It decides which tools to use. The tools are ToolStack code, so scores, prices and budget math never come from the AI.</p>
          <ol className="mt-4 space-y-2.5">
            {trace.map(s => (
              <li key={s.step} className="rounded-xl border border-slate-200 p-3 text-sm">
                <div className="flex items-start gap-2">
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${s.type === 'model' ? 'bg-violet-100 text-violet-700' : s.type === 'note' ? 'bg-amber-100 text-amber-700' : 'bg-brand-100 text-brand-700'}`}>
                    <Icon name={s.type === 'model' ? 'spark' : s.type === 'note' ? 'info' : 'cpu'} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{s.label}</p>
                    {s.summary && <p className="text-slate-600">{s.summary}</p>}
                    <p className="mt-1 text-xs text-slate-400">
                      {s.type === 'tool' ? (s.actor === 'ai' ? 'Chosen by the AI' : 'Chosen by built-in rules') + ` · tool ${s.name}` : s.type === 'model' ? 'AI model call' : 'Note'}
                      {s.ms > 0 && ` · ${s.ms} ms`}{s.tokens && ` · ${s.tokens.input + s.tokens.output} tokens`}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </Drawer>
  )
}

// Chat with the advisor about the plan. Answers can change the stack, show a comparison or a researched label.
export function AdvisorChat({ onCompare, onResearch, compact = false }: { onCompare?: () => void; onResearch?: () => void; compact?: boolean }) {
  const { messages, run, busy, tools } = useStore()
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)
  // The description and the advisor's summary are shown on the plan itself, so the chat starts after them.
  const first = messages.findIndex(m => m.role === 'advisor' && !m.question)
  const chat = messages.slice(first + 1)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [messages.length, busy?.steps.length])
  const send = async (t: string) => { const v = t.trim(); if (!v || busy) return; setText(''); await run('chat', v) }
  const SUGGEST = ['Is there a cheaper option?', 'Does this work with my software?', 'Compare the top two phone tools', 'What should I try first?']
  return (
    <div className="flex h-full flex-col">
      <div className={`flex-1 space-y-3 overflow-y-auto ${compact ? 'max-h-[420px]' : ''}`}>
        {chat.length === 0 && !busy && <p className="text-sm text-slate-500">Ask anything about your plan. The advisor can find cheaper options, check what works with your software, compare tools, swap a tool, or read a vendor's website you paste here.</p>}
        {chat.map((m, i) => m.role === 'owner' ? (
          <div key={i} className="ml-8 rounded-2xl rounded-br-md bg-ink-900 px-4 py-2.5 text-sm text-white">{m.text}</div>
        ) : (
          <div key={i} className="mr-4 rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 fade">
            <p className="whitespace-pre-line">{m.text}</p>
            {m.compare && m.compare.length > 1 && <button onClick={onCompare} className="btn-ghost btn-sm mt-3"><Icon name="list" className="h-3.5 w-3.5" />Open comparison: {m.compare.map(id => tools.find(t => t.id === id)?.name.split(' (')[0]).join(' vs ')}</button>}
            {m.research && <button onClick={onResearch} className="btn-ghost btn-sm mt-3"><Icon name="search" className="h-3.5 w-3.5" />Review the label for {m.research.draft.name}</button>}
            {m.source && <div className="mt-2"><SourceBadge source={m.source} /></div>}
          </div>
        ))}
        {busy && busy.intent === 'chat' && <LiveSteps status={busy.status} steps={busy.steps} />}
        <div ref={end} />
      </div>
      {chat.length === 0 && <div className="mt-3 flex flex-wrap gap-2">{SUGGEST.map(s => <button key={s} disabled={!!busy} onClick={() => send(s)} className="chip bg-slate-100 text-slate-700 hover:bg-slate-200 py-1.5 px-3 cursor-pointer">{s}</button>)}</div>}
      <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); send(text) }}>
        <label htmlFor="ask" className="sr-only">Ask the advisor</label>
        <input id="ask" className="input" placeholder="Ask about your plan..." value={text} onChange={e => setText(e.target.value)} maxLength={2000} />
        <button className="btn-primary shrink-0" disabled={!text.trim() || !!busy} aria-label="Send"><Icon name="send" /></button>
      </form>
    </div>
  )
}
