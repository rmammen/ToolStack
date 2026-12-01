import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import data from '../data/tools.json'
import { buildStack, rank, recommendSpend, type Profile, type Scored, type SpendAdvice, type Tool } from './engine'
import { userCount, usageLevel } from './questions'
import type { TraceStep } from './agents'

export const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch { return d } }
export const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* storage unavailable */ } }

// Keys are versioned so data saved by older builds is ignored.
export const K = { profile: 'toolstack1.profile', drafts: 'toolstack1.drafts', compare: 'toolstack1.compare', priorities: 'toolstack1.priorities', pilot: 'toolstack1.pilot' }

export type Priority = { id: string; label: string }

type Store = {
  profile: Profile | null; setProfile: (p: Profile | null) => void
  tools: Tool[]; drafts: Tool[]; addDraft: (t: Tool) => void; removeDraft: (id: string) => void
  ranked: Scored[]; spend: SpendAdvice | null
  compare: string[]; toggleCompare: (id: string) => void; setCompare: (ids: string[]) => void
  priorities: Priority[]; setPriorities: (p: Priority[]) => void
  // Agent trace for the "How ToolStack decided" panel. Kept in memory only.
  trace: TraceStep[]; setTrace: (t: TraceStep[]) => void
}
const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

export const DEFAULT_PRIORITIES: Priority[] = [
  { id: 'cost', label: 'Cost' }, { id: 'ease', label: 'Ease of use' }, { id: 'integrations', label: 'Integrations' }, { id: 'support', label: 'Support and reliability' },
]

export function StoreProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(() => load(K.profile, null))
  const [drafts, setDrafts] = useState<Tool[]>(() => load(K.drafts, []))
  const [compare, setCompare] = useState<string[]>(() => load(K.compare, []))
  const [priorities, setPriorities] = useState<Priority[]>(() => load(K.priorities, DEFAULT_PRIORITIES))
  const [trace, setTrace] = useState<TraceStep[]>([])
  useEffect(() => save(K.profile, profile), [profile])
  useEffect(() => save(K.drafts, drafts), [drafts])
  useEffect(() => save(K.compare, compare), [compare])
  useEffect(() => save(K.priorities, priorities), [priorities])

  const tools = useMemo(() => [...(data.tools as Tool[]), ...drafts], [drafts])
  // When the owner is unsure of a budget, rank once with no budget limit, recommend an amount from expected use, then rank against that amount.
  const { ranked, spend } = useMemo(() => {
    if (!profile) return { ranked: [], spend: null }
    const a = profile.answers
    const level = a ? usageLevel(a) : 'light'
    const users = a ? userCount(a) : 1
    if (profile.budgetKnown !== false) {
      const r = rank(tools, profile)
      return { ranked: r, spend: recommendSpend(buildStack(r, profile), level, users) }
    }
    const open = { ...profile, budget: 100_000 }
    const rec = recommendSpend(buildStack(rank(tools, open), open), level, users)
    return { ranked: rank(tools, { ...profile, budget: rec.amount }), spend: rec }
  }, [tools, profile])

  const value: Store = {
    profile, setProfile, tools, drafts, ranked, spend, compare, setCompare, priorities, setPriorities, trace, setTrace,
    addDraft: t => setDrafts(d => [...d.filter(x => x.id !== t.id), t]),
    removeDraft: id => { setDrafts(d => d.filter(x => x.id !== id)); setCompare(c => c.filter(x => x !== id)) },
    toggleCompare: id => setCompare(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id])),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
