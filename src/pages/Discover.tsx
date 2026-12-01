import { useState } from 'react'
import { PROBLEMS, isBuiltInProblem, type Tool } from '../lib/engine'
import { runResearch, type Fact, type ResearchResult, type TraceStep } from '../lib/agents'
import { useStore } from '../lib/store'
import { TracePanel } from '../components/TracePanel'
import { AgentStatus } from '../components/AgentStatus'
import { Icon, NotVerified, NutritionLabel, Option, OtherInput, PageHeader, Tag, Wrap } from '../components/ui'

type Draft = { name: string; url: string; category: string; price: string; integrations: string; features: string; privacyUrl: string; privacy: string; cancellation: string; risks: string; solves: string[] }
const EMPTY: Draft = { name: '', url: '', category: '', price: '', integrations: '', features: '', privacyUrl: '', privacy: '', cancellation: '', risks: '', solves: [] }
const list = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean)
const verifiedPrice = (r: ResearchResult | null) => (r?.label.startingMonthlyPrice.verified ? `$${r.label.startingMonthlyPrice.value}/month` : '')

function toTool(d: Draft, r: ResearchResult | null): Tool {
  const n = d.price.match(/\$\s?(\d+(?:\.\d+)?)/)
  // Keep the quoted price wording only if the owner left the agent's verified price unchanged.
  const quoted = r && d.price && d.price === verifiedPrice(r)
  return {
    id: 'draft-' + (d.name || d.url).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40), name: d.name || 'Untitled tool', vendor: d.name || 'Unknown', url: d.url,
    category: d.category || 'Added by you', solves: d.solves.filter(isBuiltInProblem), businessTypes: ['any'], draft: true,
    pricing: quoted ? r!.draft.pricing : { startingMonthly: /free/i.test(d.price) ? 0 : n ? +n[1] : null, paidMonthly: null, display: d.price ? `${d.price} (entered by you, Not Verified)` : 'Not Verified', source: d.url },
    integrations: list(d.integrations), features: [...list(d.features), ...d.solves.filter(x => !isBuiltInProblem(x))],
    privacy: { summary: d.privacy || null, url: d.privacyUrl || null }, cancellation: d.cancellation || null,
    risks: list(d.risks).length ? list(d.risks) : ['Drafted from the vendor page or entered by you. Confirm every fact before relying on it.'], setup: 3, maturity: 2,
  }
}

// One row of the agent's findings: value, the exact quote it came from, and whether code found that quote on the page.
function FactRow({ label, f, show }: { label: string; f: Fact<unknown>; show?: (v: unknown) => string }) {
  const text = (v: unknown) => (show ? show(v) : String(v))
  return (
    <tr className="border-t border-slate-200 align-top">
      <th scope="row" className="py-2 pr-3 text-left font-medium text-navy-900 w-32">{label}</th>
      <td className="py-2 pr-3">
        {f.verified ? <span className="text-slate-900">{text(f.value)}</span> : <span className="text-slate-500">{f.suggestion ? `Possible: ${f.suggestion}` : f.rejected !== undefined ? `Proposed: ${text(f.rejected)}` : 'Not found on the page'}</span>}
        {f.quote && <p className="mt-1 text-xs text-slate-500">Quote: "{f.quote}"</p>}
      </td>
      <td className="py-2 w-28">{f.verified ? <span className="chip bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200"><Icon name="check" className="h-3 w-3" />Verified</span> : <NotVerified />}</td>
    </tr>
  )
}

export default function Discover() {
  const { addDraft, drafts, removeDraft } = useStore()
  const [url, setUrl] = useState('')
  const [d, setD] = useState<Draft | null>(null)
  const [research, setResearch] = useState<ResearchResult | null>(null)
  const [trace, setTrace] = useState<TraceStep[]>([])
  const [status, setStatus] = useState<{ kind: 'idle' | 'loading' | 'error' | 'saved'; msg?: string }>({ kind: 'idle' })

  const read = async () => {
    if (!/^https?:\/\/\S+\.\S+/.test(url)) return setStatus({ kind: 'error', msg: 'Enter a full web address that starts with https://' })
    setStatus({ kind: 'loading' }); setResearch(null)
    try {
      const { result: r, trace: t } = await runResearch(url)
      const L = r.label, ok = (f: Fact<string>) => (f.verified ? f.value ?? '' : '')
      setResearch(r); setTrace(t)
      // Only verified facts are filled in. Everything else starts blank so the owner sees it is Not Verified.
      setD({ ...EMPTY, url: r.pageUrl, name: ok(L.name) || r.draft.name, category: ok(L.category),
        price: verifiedPrice(r) || (L.freePlan.verified && L.freePlan.value ? 'Free plan' : ''),
        integrations: L.integrations.filter(f => f.verified).map(f => f.value).join(', '), features: L.features.filter(f => f.verified).map(f => f.value).join(', '),
        privacyUrl: r.privacyUrl ?? '', privacy: ok(L.privacy), cancellation: ok(L.cancellation) })
      setStatus({ kind: 'idle', msg: `${r.counts.verified} of ${r.counts.total} facts were found word for word on the page. Check every field below before saving.` })
    } catch (e) {
      setD({ ...EMPTY, url })
      setStatus({ kind: 'error', msg: `${(e as Error).message}. You can fill in the details yourself below.` })
    }
  }
  const field = (k: keyof Omit<Draft, 'solves'>, label: string, hint?: string) => (
    <label key={k} className="block"><span className="label">{label}</span>
      <input className="input mt-1.5" value={d![k]} onChange={e => setD({ ...d!, [k]: e.target.value })} placeholder={hint} />
    </label>
  )
  const toggle = (id: string) => setD({ ...d!, solves: d!.solves.includes(id) ? d!.solves.filter(x => x !== id) : [...d!.solves, id] })
  const L = research?.label
  return (
    <>
      <PageHeader title="Add a tool">Considering a tool that is not in our list? Paste its website address. The Research Agent reads the page and drafts a label. A fact is marked Verified only if its exact words appear on the page. You review everything before it is saved.</PageHeader>
      <Wrap>
        <div className="card p-5">
          <label className="label" htmlFor="vendor-url">Tool website address</label>
          <div className="mt-1.5 flex flex-col sm:flex-row gap-2">
            <input id="vendor-url" className="input" value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === 'Enter' && read()} placeholder="https://www.example.com/pricing" />
            <button className="btn-primary shrink-0" onClick={read} disabled={status.kind === 'loading'}>{status.kind === 'loading' ? 'Reading page...' : 'Read page'}</button>
            <button className="btn-ghost shrink-0" onClick={() => { setD({ ...EMPTY, url }); setResearch(null); setStatus({ kind: 'idle' }) }}>Enter details myself</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Tip: a pricing page usually has the most facts. Text from the page is sent to Google's Gemini API to draft the label and is not stored.</p>
          {status.kind === 'loading' && <div className="mt-3"><AgentStatus message="Research Agent is reading the vendor page and checking each quote…" /></div>}
          {status.msg && <p className={`mt-3 text-sm ${status.kind === 'error' ? 'text-red-700' : status.kind === 'saved' ? 'text-brand-800' : 'text-slate-600'}`} role="status">{status.msg}</p>}
        </div>

        {L && research && (
          <section className="card p-5 mt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="h-section">What the Research Agent found</h2>
              <p className="text-sm text-slate-500">{research.counts.verified} verified · {research.counts.total - research.counts.verified} Not Verified</p>
            </div>
            <p className="mt-1 text-sm text-slate-600">From <a className="underline" href={research.pageUrl} target="_blank" rel="noreferrer">{research.pageUrl.replace(/^https?:\/\//, '')}</a>. {research.source === 'ai' ? 'Quotes were checked word for word by ToolStack code.' : 'The AI reader was not available, so nothing could be verified. Possible values come from simple pattern matching.'}</p>
            <div className="overflow-x-auto"><table className="mt-3 w-full text-sm min-w-[520px]"><tbody>
              <FactRow label="Name" f={L.name} />
              <FactRow label="Category" f={L.category} />
              <FactRow label="Starting price" f={L.startingMonthlyPrice} show={v => `$${v} a month`} />
              <FactRow label="Free plan" f={L.freePlan} show={v => (v ? 'Yes' : 'No')} />
              {L.integrations.map((f, i) => <FactRow key={'i' + i} label={i === 0 ? 'Integrations' : ''} f={f} />)}
              {L.features.map((f, i) => <FactRow key={'f' + i} label={i === 0 ? 'Features' : ''} f={f} />)}
              <FactRow label="Privacy" f={L.privacy} />
              <FactRow label="Cancellation" f={L.cancellation} />
            </tbody></table></div>
          </section>
        )}
        {trace.length > 0 && <div className="mt-6"><TracePanel trace={trace} /></div>}

        {d && (
          <div className="grid lg:grid-cols-2 gap-6 mt-6">
            <div className="card p-5 space-y-4">
              <div className="flex justify-between items-center"><h2 className="h-section">Review and confirm</h2><NotVerified label="Draft" /></div>
              <p className="text-sm text-slate-600">Verified facts are filled in. Anything you type yourself is saved as Not Verified.</p>
              {field('name', 'Tool name')}{field('url', 'Website')}{field('category', 'What it does', 'For example, AI phone answering')}
              {field('price', 'Pricing', 'Copy it exactly from the vendor, for example $29/month')}
              {field('integrations', 'Integrations, separated by commas')}{field('features', 'Features, separated by commas')}
              {field('privacyUrl', 'Privacy policy address')}{field('privacy', 'How it handles your data', 'Leave blank if you are not sure')}{field('cancellation', 'Cancellation terms', 'Leave blank if you are not sure')}{field('risks', 'Risks, separated by commas')}
              <fieldset>
                <legend className="label">Problems it helps with</legend>
                <div className="mt-2 grid sm:grid-cols-2 gap-2">{PROBLEMS.map(p => <Option key={p.id} on={d.solves.includes(p.id)} onClick={() => toggle(p.id)}>{p.label}</Option>)}</div>
                <p className="mt-4 text-sm font-medium text-slate-900">Other</p>
                <div className="mt-1.5"><OtherInput placeholder="Describe another problem it helps with" onAdd={v => !d.solves.includes(v) && setD({ ...d, solves: [...d.solves, v] })} /></div>
                {d.solves.some(x => !isBuiltInProblem(x)) && <div className="mt-3 flex flex-wrap gap-2">{d.solves.filter(x => !isBuiltInProblem(x)).map(x => <Tag key={x} onRemove={() => toggle(x)}>{x}</Tag>)}</div>}
              </fieldset>
              <button className="btn-primary w-full" disabled={!d.name.trim()} onClick={() => { addDraft(toTool(d, research)); setStatus({ kind: 'saved', msg: `${d.name} was added. It now appears in your recommendations and comparisons, marked as a draft.` }) }}>Confirm and save to my tools</button>
            </div>
            <div><p className="text-sm text-slate-500 mb-2">Preview</p><NutritionLabel tool={toTool(d, research)} /></div>
          </div>
        )}
        {drafts.length > 0 && (
          <section className="mt-8">
            <h2 className="h-section">Tools you added</h2>
            <div className="mt-3 flex flex-wrap gap-2">{drafts.map(t => <Tag key={t.id} onRemove={() => removeDraft(t.id)}>{t.name}</Tag>)}</div>
          </section>
        )}
      </Wrap>
    </>
  )
}
