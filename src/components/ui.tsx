import { useEffect, useRef, type ReactNode } from 'react'
import type { Scored, Tool } from '../lib/engine'

const PATHS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  x: 'M7 7l10 10M17 7L7 17',
  alert: 'M12 8v5m0 3.5v.5M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  external: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  swap: 'M7 16V4M7 4L3 8M7 4l4 4M17 8v12M17 20l4-4M17 20l-4-4',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z',
  chat: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z',
  send: 'M5 12l14-7-5 14-2.5-5.5L5 12z',
  shield: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  dollar: 'M12 3v18M16.5 7.5C16 6 14.3 5 12 5c-2.8 0-4.5 1.4-4.5 3.3 0 4.4 9 2.2 9 6.9 0 1.9-1.9 3.3-4.5 3.3-2.4 0-4.2-1-4.8-2.7',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-3.5-3.5',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3',
  print: 'M7 9V3h10v6M7 17H5a2 2 0 01-2-2v-4a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2h-2M7 14h10v7H7z',
  info: 'M12 16v-5M12 8h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  cpu: 'M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M7 5h10a2 2 0 012 2v10a2 2 0 01-2 2H7a2 2 0 01-2-2V7a2 2 0 012-2zM9 9h6v6H9z',
}
export type IconName = keyof typeof PATHS
export function Icon({ name, className = 'h-4 w-4' }: { name: IconName; className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true"><path d={PATHS[name]} /></svg>
}

export const Wrap = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${className}`}>{children}</div>

export const NotVerified = ({ label = 'Not Verified' }: { label?: string }) => (
  <span className="chip bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200" title="We could not confirm this on the vendor's website. Check it before you buy.">{label}</span>
)
export const Verified = ({ label = 'Verified' }: { label?: string }) => (
  <span className="chip bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200"><Icon name="check" className="h-3 w-3" />{label}</span>
)

// Monogram tile for a tool (no third-party logos).
const TINTS = ['bg-brand-100 text-brand-800', 'bg-sky-100 text-sky-800', 'bg-violet-100 text-violet-800', 'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-800', 'bg-slate-200 text-slate-800']
export function ToolMark({ tool, size = 'md' }: { tool: Pick<Tool, 'name' | 'id'>; size?: 'sm' | 'md' | 'lg' }) {
  const i = [...tool.id].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length
  const dim = size === 'sm' ? 'h-8 w-8 text-xs rounded-lg' : size === 'lg' ? 'h-14 w-14 text-lg rounded-2xl' : 'h-11 w-11 text-sm rounded-xl'
  return <span className={`flex shrink-0 items-center justify-center font-bold ${dim} ${TINTS[i]}`} aria-hidden="true">{tool.name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()}</span>
}

// Score out of 100 as a ring.
export function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const r = size / 2 - 4, c = 2 * Math.PI * r
  const tone = score >= 75 ? 'stroke-brand-500' : score >= 55 ? 'stroke-sky-500' : 'stroke-amber-500'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Score ${score} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} className="stroke-slate-100" strokeWidth="5" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} className={tone} strokeWidth="5" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-900 tabular-nums">{score}</span>
    </div>
  )
}

export function ScoreBars({ s }: { s: Scored }) {
  return (
    <ul className="space-y-3">
      {s.breakdown.map(b => (
        <li key={b.key}>
          <div className="flex justify-between text-xs"><span className="font-semibold text-slate-800">{b.label}</span><span className="text-slate-500 tabular-nums">{b.points} / {b.max}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(b.points / b.max) * 100}%` }} /></div>
          <p className="text-xs text-slate-500 mt-1">{b.reason}</p>
        </li>
      ))}
    </ul>
  )
}

// Short price text for cards: the known starting price, or Not Verified.
export function Price({ tool, long = false }: { tool: Tool; long?: boolean }) {
  const p = tool.pricing
  if (p.startingMonthly === null) return <span className="inline-flex items-center gap-2"><NotVerified label="Price Not Verified" />{long && <span className="text-xs text-slate-500">{p.display}</span>}</span>
  const main = p.startingMonthly === 0 ? 'Free plan' : `$${p.startingMonthly}/mo`
  const paid = p.startingMonthly === 0 ? (p.paidMonthly !== null ? `paid from $${p.paidMonthly}/mo` : 'paid plan Not Verified') : null
  return <span><span className="font-semibold text-slate-900">{main}</span>{paid && <span className="text-slate-500">, {paid}</span>}</span>
}

const Row = ({ k, children }: { k: string; children: ReactNode }) => (
  <div className="grid grid-cols-[110px_1fr] gap-3 border-t border-slate-200 py-3 text-sm"><dt className="font-semibold text-slate-900">{k}</dt><dd className="text-slate-700 min-w-0">{children}</dd></div>
)
const Src = ({ href, label = 'Source' }: { href: string; label?: string }) => <a className="inline-flex items-center gap-1 text-brand-700 underline underline-offset-2 hover:text-brand-900 break-all" href={href} target="_blank" rel="noreferrer">{label}<Icon name="external" className="h-3 w-3 shrink-0" /></a>

// The tool's "nutrition label": every fact with a source, and Not Verified where we could not confirm it.
export function ToolLabel({ tool }: { tool: Tool }) {
  const p = tool.pricing
  return (
    <div>
      <div className="flex items-center gap-3">
        <ToolMark tool={tool} size="lg" />
        <div className="min-w-0">
          <h3 className="text-xl font-bold text-slate-900 leading-tight">{tool.name}</h3>
          <p className="text-sm text-slate-500">{tool.vendor} · {tool.category}</p>
        </div>
        {tool.draft && <span className="ml-auto"><NotVerified label="Added by you" /></span>}
      </div>
      <dl className="mt-4 border-b border-slate-200">
        <Row k="Price">{p.startingMonthly === null ? <NotVerified /> : <Price tool={tool} />}<p className="text-xs text-slate-500 mt-1">{p.display}</p>
          {tool.priceCheck && <p className="text-xs text-brand-800 mt-1"><Icon name="check" className="inline h-3 w-3" /> Quote found on the vendor page on {tool.priceCheck.checkedOn}: "{tool.priceCheck.quote}"</p>}
          {p.source && <div className="mt-1"><Src href={p.source} label="Pricing page" /></div>}</Row>
        <Row k="Good for">{tool.features.length ? <ul className="list-disc pl-4 space-y-0.5">{tool.features.map(f => <li key={f}>{f}</li>)}</ul> : <NotVerified />}</Row>
        <Row k="Works with">{tool.integrations.length ? <div className="flex flex-wrap gap-1">{tool.integrations.map(i => <span key={i} className="chip bg-slate-100 text-slate-700">{i}</span>)}</div> : <NotVerified />}<p className="text-xs text-slate-500 mt-1">As listed by the vendor.</p></Row>
        <Row k="Your data">{tool.privacy.summary ?? <NotVerified />}{tool.privacy.url && <div className="mt-1"><Src href={tool.privacy.url} label="Privacy policy" /></div>}</Row>
        <Row k="Cancelling">{tool.cancellation ?? <NotVerified />}</Row>
        <Row k="Watch out">{tool.risks.length ? <ul className="list-disc pl-4 space-y-0.5">{tool.risks.map(r => <li key={r}>{r}</li>)}</ul> : <NotVerified />}</Row>
        <Row k="Setup effort">{tool.setup} of 5 <span className="text-xs text-slate-500">(our estimate, lower is easier)</span></Row>
        <Row k="Website">{tool.url ? <Src href={tool.url} label={tool.url.replace(/^https?:\/\/(www\.)?/, '')} /> : <NotVerified />}</Row>
      </dl>
      <p className="text-xs text-slate-500 mt-3">Facts come from the vendor's public pages. Confirm them on the vendor's website before you buy.</p>
    </div>
  )
}

// Side panel (right on desktop, bottom sheet on phones). Focus moves into it and Escape closes it.
export function Drawer({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', k); document.body.style.overflow = ''; prev?.focus() }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-950/40 backdrop-blur-[2px] fade" onClick={onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}
        className={`mt-auto sm:mt-0 h-[92vh] sm:h-full w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} overflow-y-auto rounded-t-3xl sm:rounded-none bg-white shadow-lift outline-none`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur px-5 py-4">
          <p className="font-semibold text-slate-900">{title}</p>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" aria-label="Close"><Icon name="close" className="h-5 w-5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function Empty({ title, text, action, icon = 'spark' }: { title: string; text: string; action?: ReactNode; icon?: IconName }) {
  return (
    <div className="card mx-auto max-w-xl p-10 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Icon name={icon} className="h-6 w-6" /></span>
      <h2 className="mt-4 text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 text-slate-600">{text}</p>
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  )
}

export function ErrorBanner({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 fade">
      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="flex-1">{message}</p>
      <button onClick={onClose} className="rounded p-0.5 hover:bg-red-100" aria-label="Dismiss"><Icon name="x" className="h-4 w-4" /></button>
    </div>
  )
}

// Who produced an advisor answer, in plain words.
export function SourceBadge({ source }: { source: 'ai' | 'rules' | 'mixed' }) {
  const [label, cls, tip] = source === 'ai' ? ['AI advisor', 'bg-violet-50 text-violet-800 ring-violet-200', 'The AI chose which tools to run and wrote this answer. Numbers come from ToolStack code.']
    : source === 'mixed' ? ['AI + built-in rules', 'bg-sky-50 text-sky-800 ring-sky-200', 'The AI started and ToolStack rules finished or checked the answer.']
    : ['Built-in rules', 'bg-slate-100 text-slate-700 ring-slate-200', 'The AI was not available, so fixed rules chose the tools. Numbers are the same.']
  return <span className={`chip ring-1 ring-inset ${cls}`} title={tip}>{label}</span>
}

// What a score out of 100 means, in plain words. The bands match the ring colours.
export const SCORE_BANDS = [
  { min: 75, label: 'Strong fit', text: 'Solves your problems, fits your budget and is easy to start.', dot: 'bg-brand-500' },
  { min: 55, label: 'Good fit', text: 'Worth trying, with a trade-off such as price, setup or a missing connection.', dot: 'bg-sky-500' },
  { min: 0, label: 'Weaker fit', text: 'Covers part of what you need. Usually a better option exists.', dot: 'bg-amber-500' },
]
export const scoreBand = (score: number) => SCORE_BANDS.find(b => score >= b.min)!

export function ScoreGuide({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'space-y-5' : 'grid gap-8 lg:grid-cols-2'}>
      <div>
        <p className="font-semibold text-ink-900">What the number means</p>
        <p className="mt-1 text-sm text-slate-600">Every tool gets a score from 0 to 100 for your business. Higher means a better match. The same answers always give the same score, and the AI cannot change it.</p>
        <ul className="mt-4 space-y-3">
          {SCORE_BANDS.map((b, i) => (
            <li key={b.label} className="flex items-start gap-3">
              <span className="mt-0.5 w-16 shrink-0 text-sm font-semibold tabular-nums text-slate-900">{i === 0 ? '75+' : i === 1 ? '55 to 74' : 'Under 55'}</span>
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${b.dot}`} aria-hidden="true" />
              <span className="text-sm"><span className="font-semibold text-slate-900">{b.label}.</span> <span className="text-slate-600">{b.text}</span></span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="font-semibold text-ink-900">How it adds up</p>
        <ul className="mt-3 space-y-2.5">
          {[['Business fit', 35, 'Does it handle the work you described, for a business like yours?'], ['Pricing', 20, 'Free or within your budget scores highest. Unconfirmed prices get a middle score.'], ['Integrations', 20, 'Does it connect to the apps you already use?'], ['Setup ease', 15, 'How quickly you can get it running. Our estimate.'], ['Reliability', 10, 'How proven the company is. Our estimate, not a review.']].map(([l, n, t]) => (
            <li key={l as string}>
              <div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-medium text-slate-900">{l}</span><span className="tabular-nums text-slate-500">up to {n}</span></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(n as number) / 35 * 100}%` }} /></div>
              <p className="mt-1 text-xs text-slate-500">{t}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
