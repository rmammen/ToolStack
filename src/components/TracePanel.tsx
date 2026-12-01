import type { TraceStep } from '../lib/agents'

const SOURCE: Record<TraceStep['source'], [string, string]> = {
  claude: ['Claude', 'bg-brand-50 text-brand-800 ring-brand-200'],
  fallback: ['Built-in rules', 'bg-amber-50 text-amber-800 ring-amber-200'],
  owner: ['You', 'bg-accent-50 text-accent-800 ring-accent-200'],
}

// "How ToolStack decided": every agent step, in order, with what went in, what came out, tokens and time.
export function TracePanel({ trace }: { trace: TraceStep[] }) {
  const tokens = trace.reduce((n, s) => n + (s.tokens ? s.tokens.input + s.tokens.output : 0), 0)
  return (
    <section className="card p-5" aria-labelledby="trace-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="trace-title" className="h-section">How ToolStack decided</h2>
        {trace.length > 0 && <p className="text-xs text-slate-500">{trace.length} {trace.length === 1 ? 'step' : 'steps'} · {tokens.toLocaleString()} AI tokens</p>}
      </div>
      <p className="mt-1 text-sm text-slate-600">Each step an agent took, in order. Scores always come from fixed rules, never from the AI.</p>
      {trace.length === 0 ? <p className="mt-4 text-sm text-slate-500">Steps will appear here after you describe your business.</p> : (
        <ol className="mt-4 space-y-3">
          {trace.map(s => (
            <li key={s.step} className="rounded-md border border-slate-200 p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white">{s.step}</span>
                <span className="font-semibold text-navy-900">{s.agent}</span>
                <span className={`chip ring-1 ring-inset ${SOURCE[s.source][1]}`}>{SOURCE[s.source][0]}</span>
                <span className="ml-auto text-xs text-slate-500 tabular-nums">{s.ms} ms{s.tokens && ` · ${s.tokens.input} in, ${s.tokens.output} out`}</span>
              </div>
              <p className="mt-2 text-slate-600"><span className="font-medium text-slate-800">Input:</span> {s.inputSummary}</p>
              {s.note && <p className="mt-1 text-amber-800">{s.note}</p>}
              <details className="mt-2">
                <summary className="cursor-pointer text-brand-700 text-xs font-medium">Show output</summary>
                <pre className="mt-2 max-h-72 overflow-auto rounded bg-slate-50 p-2 text-xs text-slate-700 whitespace-pre-wrap break-words">{JSON.stringify(s.output, null, 2)}</pre>
              </details>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
