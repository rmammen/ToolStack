import { useState } from 'react'

// Evidence for the business problem. Only numbers stated in the text of the cited sources are plotted.
export const SOURCES = {
  wp: { label: 'Bonney et al., "The Microstructure of AI Diffusion," U.S. Census Bureau CES Working Paper 26-25 (2026), BTOS AI supplement, Nov 2025 to Jan 2026', url: 'https://www.census.gov/library/working-papers/2026/adrm/CES-WP-26-25.html' },
  story: { label: 'U.S. Census Bureau, "Large Firms With at Least 20 Employees Biggest AI Users" (May 2026)', url: 'https://www.census.gov/library/stories/2026/05/ai-use-businesses.html' },
  fed: { label: 'Federal Reserve Board, FEDS Notes, "Monitoring AI Adoption in the U.S. Economy" (April 3, 2026)', url: 'https://www.federalreserve.gov/econres/notes/feds-notes/monitoring-ai-adoption-in-the-u-s-economy-20260403.html' },
  blog: { label: 'U.S. Census Bureau, Research Matters, "Is AI Use Increasing Among Small Businesses?" (Dec 2024)', url: 'https://www.census.gov/newsroom/blogs/research-matters/2024/12/ai-use-small-businesses.html' },
}

const SIZE = [
  { group: '1 to 4 employees', now: 18, soon: 21 },
  { group: '100 to 249 employees', now: 25, soon: 34 },
  { group: '250+ employees', now: 31, soon: 40 },
]
const BARRIERS = [
  { reason: 'AI is not applicable to this business', pct: 65 },
  { reason: 'Lack of knowledge of what AI can do', pct: 22 },
  { reason: 'Concerns about privacy or security', pct: 20 },
]
const C1 = '#0f7f62', C2 = '#f97316'

function Bar({ x, y, w, h, fill, label, tip, onHover }: { x: number; y: number; w: number; h: number; fill: string; label: string; tip: string; onHover: (t: string | null) => void }) {
  return (
    <g onMouseEnter={() => onHover(tip)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(tip)} onBlur={() => onHover(null)} tabIndex={0} aria-label={tip} className="outline-none">
      <rect x={x - 4} y={y - 6} width={w + 8} height={h + 6} fill="transparent" />
      <path d={`M${x},${y + h} V${y + 4} q0,-4 4,-4 h${w - 8} q4,0 4,4 V${y + h} Z`} fill={fill} />
      <text x={x + w / 2} y={y - 6} textAnchor="middle" className="fill-slate-700 text-[12px] font-semibold tabular-nums">{label}</text>
    </g>
  )
}

export function SizeChart() {
  const [tip, setTip] = useState<string | null>(null)
  const [table, setTable] = useState(false)
  const W = 520, H = 230, top = 24, base = 190, max = 45, bw = 34
  const y = (v: number) => base - (v / max) * (base - top)
  return (
    <figure className="card p-5">
      <figcaption>
        <p className="font-semibold text-slate-900">The smallest businesses use AI least, and plan to add the least</p>
        <p className="text-sm text-slate-500">Share of U.S. firms using AI, by firm size</p>
      </figcaption>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600" aria-hidden="true">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C1 }} />Using AI now (last two weeks)</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C2 }} />Expect to use AI within six months</span>
      </div>
      {table ? (
        <table className="mt-3 w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="py-1 font-medium">Firm size</th><th className="font-medium">Using now</th><th className="font-medium">Expect within 6 months</th></tr></thead>
          <tbody>{SIZE.map(r => <tr key={r.group} className="border-t border-slate-100"><td className="py-1.5">{r.group}</td><td className="tabular-nums">{r.now}%</td><td className="tabular-nums">{r.soon}%</td></tr>)}</tbody></table>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Bar chart. 1 to 4 employees: 18% use AI now, 21% expect to. 100 to 249: 25% now, 34% expected. 250 or more: 31% now, 40% expected.">
            {[0, 20, 40].map(v => <g key={v}><line x1="40" x2={W} y1={y(v)} y2={y(v)} className="stroke-slate-100" /><text x="32" y={y(v) + 4} textAnchor="end" className="fill-slate-400 text-[11px]">{v}%</text></g>)}
            {SIZE.map((r, i) => {
              const cx = 40 + (W - 40) * (i + 0.5) / SIZE.length
              return <g key={r.group}>
                <Bar x={cx - bw - 1} y={y(r.now)} w={bw} h={base - y(r.now)} fill={C1} label={`${r.now}%`} tip={`${r.group}: ${r.now}% use AI now`} onHover={setTip} />
                <Bar x={cx + 1} y={y(r.soon)} w={bw} h={base - y(r.soon)} fill={C2} label={`${r.soon}%`} tip={`${r.group}: ${r.soon}% expect to within six months`} onHover={setTip} />
                <text x={cx} y={base + 22} textAnchor="middle" className="fill-slate-600 text-[12px]">{r.group}</text>
              </g>
            })}
            <line x1="40" x2={W} y1={base} y2={base} className="stroke-slate-300" />
          </svg>
          {tip && <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-lg bg-ink-900 px-3 py-1.5 text-xs text-white shadow-lift">{tip}</div>}
        </div>
      )}
      <div className="mt-2 flex items-start justify-between gap-3 text-xs text-slate-500">
        <p>Source: <a className="underline" href={SOURCES.wp.url} target="_blank" rel="noreferrer">U.S. Census Bureau BTOS AI supplement</a>, Nov 2025 to Jan 2026, firm-weighted.</p>
        <button className="shrink-0 underline" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button>
      </div>
    </figure>
  )
}

export function BarrierChart() {
  const [table, setTable] = useState(false)
  return (
    <figure className="card p-5">
      <figcaption>
        <p className="font-semibold text-slate-900">Why businesses do not use AI</p>
        <p className="text-sm text-slate-500">Top reasons given by firms not planning to use AI (firms could pick more than one)</p>
      </figcaption>
      {table ? (
        <table className="mt-3 w-full text-sm"><tbody>{BARRIERS.map(b => <tr key={b.reason} className="border-t border-slate-100 first:border-0"><td className="py-1.5">{b.reason}</td><td className="text-right tabular-nums">{b.pct}%</td></tr>)}</tbody></table>
      ) : (
        <ul className="mt-4 space-y-3">
          {BARRIERS.map(b => (
            <li key={b.reason} title={`${b.reason}: ${b.pct}%`}>
              <div className="flex justify-between gap-3 text-sm"><span className="text-slate-700">{b.reason}</span><span className="font-semibold tabular-nums text-slate-900">{b.pct}%</span></div>
              <div className="mt-1 h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-r-[4px] rounded-l-full" style={{ width: `${b.pct}%`, background: C1 }} /></div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-start justify-between gap-3 text-xs text-slate-500">
        <p>Source: <a className="underline" href={SOURCES.wp.url} target="_blank" rel="noreferrer">U.S. Census Bureau CES Working Paper 26-25</a>, Figure 22, firm-weighted.</p>
        <button className="shrink-0 underline" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button>
      </div>
    </figure>
  )
}
