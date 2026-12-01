import { useEffect, useState } from 'react'

// Live status while an agent step runs: what it is doing, how long it has taken, and what happens if the AI is slow.
// The 20 seconds matches AI_TIMEOUT_MS in server/ai.js.
export function AgentStatus({ message }: { message: string }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const started = Date.now()
    const t = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 500)
    return () => clearInterval(t)
  }, [message])
  return (
    <div className="flex items-start gap-3 rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-900" role="status" aria-live="polite">
      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600 animate-pulse" aria-hidden="true" />
      <div>
        <p><span className="font-medium">{message}</span> <span className="tabular-nums text-brand-800">{seconds}s</span></p>
        {seconds >= 8 && <p className="text-xs text-brand-800 mt-0.5">The AI is taking a while. If it needs more than 20 seconds, ToolStack switches to its built-in rules so you are not kept waiting.</p>}
      </div>
    </div>
  )
}
