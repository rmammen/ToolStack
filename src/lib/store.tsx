// App state, saved in this browser only. One place that runs the advisor and applies what it changed.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import data from '../data/tools.json'
import { buildStack, resolveRanking, type Profile, type Scored, type Tool } from './engine'
import { askAdvisor, approve as approveApi, type AdvisorResult, type Approval, type Message, type Pick, type Research, type Task, type TraceStep } from './api'

export const CATALOG = data.tools as Tool[]
const KEY = 'toolstack2.state'

type Saved = {
  profile: Profile | null; intake: { tasks: Task[]; assumptions: string[] } | null; picks: Pick[]
  approval: Approval | null; messages: Message[]; trace: TraceStep[]; pilotDone: Record<string, boolean>
  drafts: Tool[]; compare: string[]; edited: boolean; lastRun: { source: AdvisorResult['source']; model: string | null; ms: number; tokens: number; note: string | null } | null
}
const EMPTY: Saved = { profile: null, intake: null, picks: [], approval: null, messages: [], trace: [], pilotDone: {}, drafts: [], compare: [], edited: false, lastRun: null }
const load = (): Saved => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return EMPTY } }

type Busy = { intent: string; status: string; steps: TraceStep[] } | null
type Store = Saved & {
  tools: Tool[]; ranked: Scored[]; busy: Busy; error: string | null; clearError: () => void
  run: (intent: 'describe' | 'chat' | 'research' | 'pilot', text: string, opts?: { budget?: number | null; fresh?: boolean; approval?: Approval }) => Promise<AdvisorResult | null>
  setProfile: (p: Profile) => void
  swap: (problem: string, toolId: string) => void
  remove: (toolId: string) => void
  approve: () => Promise<Approval | null>
  togglePilot: (k: string) => void; resetPilot: () => void
  toggleCompare: (id: string) => void; setCompare: (ids: string[]) => void
  addDraft: (t: Tool) => void; removeDraft: (id: string) => void
  startOver: () => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

// The engine's proposed stack for a profile, as picks. Same code the advisor's build_stack tool runs.
export function proposePicks(profile: Profile, tools: Tool[] = CATALOG): Pick[] {
  const { ranked, spend } = resolveRanking(tools, profile)
  return buildStack(ranked, profile.budgetKnown === false ? { ...profile, budget: spend.amount } : profile).picks.map(x => ({ problem: x.problem, toolId: x.scored.tool.id }))
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, set] = useState<Saved>(load)
  const [busy, setBusy] = useState<Busy>(null)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef(s); ref.current = s
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage full or blocked */ } }, [s])
  const patch = (p: Partial<Saved>) => set(x => ({ ...x, ...p }))

  const tools = useMemo(() => [...CATALOG, ...s.drafts], [s.drafts])
  // Drafts the owner added are browsable and comparable, but never used in the proposed stack (their facts are not reviewed).
  const ranked = useMemo(() => (s.profile ? resolveRanking(CATALOG, s.profile).ranked : []), [s.profile])

  async function run(intent: 'describe' | 'chat' | 'research' | 'pilot', text: string, opts: { budget?: number | null; fresh?: boolean; approval?: Approval } = {}) {
    if (busy) return null
    const cur = ref.current
    const owner: Message = { role: 'owner', text }
    const messages = opts.fresh ? [owner] : [...cur.messages, owner]
    patch({ messages }); setError(null)
    setBusy({ intent, status: 'Starting', steps: [] })
    try {
      const r = await askAdvisor(
        { intent, messages, budget: opts.budget ?? null, session: { profile: opts.fresh ? null : cur.profile, picks: opts.fresh ? [] : cur.picks, approval: opts.fresh ? null : opts.approval ?? cur.approval } },
        e => setBusy(b => b && (e.type === 'status' ? { ...b, status: e.text } : { ...b, steps: [...b.steps, e.step] })),
      )
      const next: Partial<Saved> = {
        messages: [...messages, { role: 'advisor', text: r.reply, source: r.source, question: r.question, compare: r.compare, research: r.research }],
        trace: r.trace,
        lastRun: { source: r.source, model: r.model, ms: r.ms, tokens: r.usage.input + r.usage.output, note: r.note },
      }
      if (r.profile) { next.profile = r.profile; next.intake = r.intake; next.approval = null; next.pilotDone = {}; next.edited = false }
      if (r.picks) { next.picks = r.picks; if (!r.profile) { next.approval = null; next.edited = true } }
      if (r.compare) next.compare = r.compare
      patch(next)
      return r
    } catch (e) {
      setError((e as Error).message)
      patch({ messages: opts.fresh ? [] : cur.messages })
      return null
    } finally { setBusy(null) }
  }

  const value: Store = {
    ...s, tools, ranked, busy, error, clearError: () => setError(null), run,
    // Owner edits (challenges or budget) re-run the deterministic engine. No AI call is needed.
    setProfile: p => patch({ profile: p, picks: proposePicks(p), approval: null, pilotDone: {}, edited: true }),
    swap: (problem, toolId) => patch({ picks: [...s.picks.filter(x => x.problem !== problem && x.toolId !== toolId), { problem, toolId }].sort((a, b) => (s.profile?.problems.indexOf(a.problem) ?? 0) - (s.profile?.problems.indexOf(b.problem) ?? 0)), approval: null, edited: true }),
    remove: id => patch({ picks: s.picks.filter(x => x.toolId !== id), approval: null, edited: true }),
    approve: async () => {
      try {
        const a = await approveApi(s.picks.map(x => x.toolId))
        ref.current = { ...ref.current, approval: a }
        patch({ approval: a, pilotDone: {}, trace: [...s.trace, { step: s.trace.length + 1, at: 0, type: 'note', actor: 'rules', name: 'owner_approval', label: `You approved ${a.tools.join(', ')}`, summary: 'Human checkpoint', ms: 0 }] })
        return a
      } catch (e) { setError((e as Error).message); return null }
    },
    togglePilot: k => patch({ pilotDone: { ...s.pilotDone, [k]: !s.pilotDone[k] } }),
    resetPilot: () => patch({ pilotDone: {} }),
    toggleCompare: id => patch({ compare: s.compare.includes(id) ? s.compare.filter(x => x !== id) : [...s.compare, id].slice(-3) }),
    setCompare: ids => patch({ compare: ids.slice(0, 3) }),
    addDraft: t => patch({ drafts: [...s.drafts.filter(x => x.id !== t.id), t] }),
    removeDraft: id => patch({ drafts: s.drafts.filter(x => x.id !== id), compare: s.compare.filter(x => x !== id) }),
    startOver: () => { set(EMPTY); setError(null) },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export type { Research }
