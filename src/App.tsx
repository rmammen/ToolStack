import { useEffect, useState } from 'react'
import Home from './pages/Home'
import Start from './pages/Start'
import Plan from './pages/Plan'
import Compare from './pages/Compare'
import Pilot from './pages/Pilot'
import Tools from './pages/Tools'
import About from './pages/About'
import { useStore } from './lib/store'
import { Icon, Wrap } from './components/ui'

const PAGES: Record<string, () => React.JSX.Element> = { '': Home, start: Start, plan: Plan, compare: Compare, pilot: Pilot, tools: Tools, about: About }
const JOURNEY = ['start', 'plan', 'compare', 'pilot']

// Where the owner is in the journey: Describe, Your plan, Approve, Pilot.
function Progress({ route }: { route: string }) {
  const { profile, approval } = useStore()
  const steps = [
    { id: 'start', label: 'Describe', done: !!profile, href: '#/start' },
    { id: 'plan', label: 'Your plan', done: !!profile, href: profile ? '#/plan' : undefined },
    { id: 'approve', label: 'Approve', done: !!approval, href: profile ? '#/plan' : undefined },
    { id: 'pilot', label: '30-day pilot', done: false, href: approval ? '#/pilot' : undefined },
  ]
  const current = route === 'start' ? 0 : route === 'pilot' ? 3 : approval ? 3 : 1
  return (
    <nav aria-label="Progress" className="border-b border-slate-200 bg-white no-print">
      <Wrap><ol className="flex items-center gap-1 overflow-x-auto py-3 text-sm">
        {steps.map((s, i) => {
          const active = i === current
          const inner = (
            <span className={`flex items-center gap-2 rounded-full px-3 py-1.5 whitespace-nowrap ${active ? 'bg-ink-900 text-white' : s.done ? 'text-brand-800' : 'text-slate-400'}`}>
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${active ? 'bg-white text-ink-900' : s.done ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-500'}`}>{s.done && !active ? <Icon name="check" className="h-3 w-3" /> : i + 1}</span>
              {s.label}
            </span>
          )
          return (
            <li key={s.id} className="flex items-center gap-1" aria-current={active ? 'step' : undefined}>
              {s.href && !active ? <a href={s.href} className="rounded-full hover:bg-slate-100">{inner}</a> : inner}
              {i < steps.length - 1 && <span className="h-px w-4 sm:w-8 bg-slate-200" aria-hidden="true" />}
            </li>
          )
        })}
      </ol></Wrap>
    </nav>
  )
}

export default function App() {
  const read = () => location.hash.replace(/^#\/?/, '').split(/[?#]/)[0]
  const [route, setRoute] = useState(read)
  const [open, setOpen] = useState(false)
  const { profile } = useStore()
  useEffect(() => {
    const on = () => {
      setRoute(read()); setOpen(false)
      // "#/about#privacy" opens the page and scrolls to that section.
      const anchor = location.hash.split('#')[2]
      setTimeout(() => (anchor ? document.getElementById(anchor)?.scrollIntoView() : window.scrollTo(0, 0)), 0)
    }
    if (location.hash.split('#')[2]) on()
    addEventListener('hashchange', on); return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    const names: Record<string, string> = { start: 'Describe your business', plan: 'Your AI plan', compare: 'Compare tools', pilot: '30-day pilot', tools: 'Browse AI tools', about: 'How it works' }
    document.title = names[route] ? `${names[route]} | ToolStack` : 'ToolStack | The right AI tools for your small business'
  }, [route])
  const Page = PAGES[route] ?? Home
  const links: [string, string][] = [...(profile ? [['plan', 'My plan'] as [string, string]] : []), ['tools', 'Browse tools'], ['about', 'How it works']]
  const cta = profile ? <a href="#/plan" className="btn-primary btn-sm sm:px-4 sm:py-2 sm:text-sm">My plan</a> : <a href="#/start" className="btn-primary btn-sm sm:px-4 sm:py-2 sm:text-sm">Get my AI plan</a>
  return (
    <div className="min-h-screen flex flex-col bg-paper text-slate-800">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 btn-dark">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur no-print">
        <Wrap className="flex h-16 items-center gap-6">
          <a href="#/" className="flex items-center gap-2.5 font-bold text-ink-900 text-lg tracking-tight shrink-0">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-8 w-8" />ToolStack
          </a>
          <nav className="hidden md:flex items-center gap-1 text-sm" aria-label="Main">
            {links.map(([id, l]) => <a key={id} href={`#/${id}`} aria-current={route === id ? 'page' : undefined} className={`rounded-lg px-3 py-2 font-medium ${route === id ? 'bg-slate-100 text-ink-900' : 'text-slate-600 hover:text-ink-900 hover:bg-slate-50'}`}>{l}</a>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {cta}
            <button className="md:hidden rounded-lg p-2 text-slate-700 hover:bg-slate-100" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? 'close' : 'menu'} className="h-5 w-5" /></button>
          </div>
        </Wrap>
        {open && <nav className="md:hidden border-t border-slate-200 bg-white px-4 py-2" aria-label="Main">{links.map(([id, l]) => <a key={id} href={`#/${id}`} className="block rounded-lg px-3 py-3 font-medium text-slate-700 hover:bg-slate-50">{l}</a>)}</nav>}
      </header>
      {JOURNEY.includes(route) && <Progress route={route} />}
      <main id="main" className="flex-1">
        <Page />
      </main>
      <footer className="border-t border-slate-200 bg-white text-sm text-slate-500 no-print">
        <Wrap className="flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between">
          <p><span className="font-semibold text-ink-900">ToolStack</span> · Free, independent advice on AI tools for small businesses. We earn nothing from vendors.</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Footer">
            <a href="#/tools" className="hover:text-ink-900">Browse tools</a>
            <a href="#/about" className="hover:text-ink-900">How it works</a>
            <a href="#/about#privacy" className="hover:text-ink-900">Privacy and terms</a>
          </nav>
        </Wrap>
      </footer>
    </div>
  )
}
