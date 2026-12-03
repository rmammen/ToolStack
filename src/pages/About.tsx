import { SCORE_PARTS } from '../lib/engine'
import { BarrierChart, SizeChart, SOURCES } from '../components/Charts'
import { Icon, Wrap } from '../components/ui'

const TOOLS: [string, string][] = [
  ['save_business_profile', 'Turns your description into challenges, software, team size and tasks. Code rejects any budget you did not give.'],
  ['ask_owner', 'Asks you one short question when your description is too vague to act on.'],
  ['rank_tools', 'Scores every tool in the catalog for your business with fixed rules.'],
  ['build_stack', 'Picks one tool per challenge and keeps the known cost within your budget.'],
  ['swap_tool / remove_tool', 'Changes the stack when you ask, after checking the tool really solves that challenge.'],
  ['check_budget', 'Adds up the known cost and finds cheaper tools for the same job.'],
  ['check_compatibility', 'Checks which tools list a connection to the software you already use.'],
  ['compare_tools', 'Puts 2 to 4 tools side by side.'],
  ['get_tool_details', "Looks up one tool's full label."],
  ['research_vendor', 'Reads a vendor page you paste and keeps a fact only if its exact words are on the page.'],
  ['create_pilot_plan', 'Builds the 30-day plan. It refuses until you approve your stack.'],
]

const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-24 border-t border-slate-200 py-10 first:border-0 first:pt-0"><h2 className="text-2xl font-bold tracking-tight text-ink-900">{title}</h2><div className="mt-4 space-y-4 text-slate-700 leading-relaxed">{children}</div></section>
)

export default function About() {
  return (
    <Wrap className="max-w-4xl py-10">
      <p className="eyebrow">How it works</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">An AI advisor with guardrails you can see</h1>
      <p className="mt-3 text-lg text-slate-600">ToolStack is free, independent advice on AI tools for small businesses and startups. Here is exactly what the AI does, what it is not allowed to do, and where our numbers come from.</p>
      <nav className="mt-6 flex flex-wrap gap-2 text-sm" aria-label="On this page">{[['advisor', 'The AI advisor'], ['scores', 'How scores work'], ['evidence', 'Why it matters'], ['privacy', 'Privacy and terms']].map(([id, l]) => <a key={id} href={`#/about#${id}`} className="chip bg-white px-3 py-1.5 text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50">{l}</a>)}</nav>

      <div className="mt-10">
        <Section id="advisor" title="The AI advisor">
          <p>ToolStack has one AI agent, the advisor. It reads what you write and decides which of its tools to use, in what order, and when it has enough to answer. If your description is vague, it asks you one question first. When you ask a follow-up like "is there something cheaper?", it chooses the tools that answer it.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="card p-5"><p className="flex items-center gap-2 font-semibold text-violet-900"><Icon name="spark" className="h-4 w-4" />What the AI decides</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm"><li>Which challenges your description describes</li><li>Which tools to run, and in what order</li><li>Whether to ask you a question</li><li>How to explain the result in plain words</li></ul></div>
            <div className="card p-5"><p className="flex items-center gap-2 font-semibold text-brand-800"><Icon name="cpu" className="h-4 w-4" />What code decides (never the AI)</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm"><li>Every score, price and budget total</li><li>Which integrations are listed</li><li>Whether a vendor quote is really on the page</li><li>That the pilot waits for your approval</li></ul></div>
          </div>
          <p>Code also checks every answer the AI writes: a dollar amount no tool returned gets the answer replaced, and any tool with an unconfirmed price must be named as Not Verified. If the AI is slow, unavailable or stops early, the same tools run by fixed rules, so you always get a result. The "How ToolStack decided" button on your plan shows every step and who chose it.</p>
          <details className="card p-5 text-sm"><summary className="cursor-pointer font-semibold text-ink-900">The advisor's 12 tools</summary><dl className="mt-3 space-y-2">{TOOLS.map(([n, d]) => <div key={n}><dt className="font-mono text-xs text-brand-800">{n}</dt><dd className="text-slate-600">{d}</dd></div>)}</dl></details>
        </Section>

        <Section id="scores" title="How scores work">
          <p>Each tool gets a score out of 100 for your business. The same answers always give the same score.</p>
          <ul className="grid gap-3 sm:grid-cols-2">{SCORE_PARTS.map(p => <li key={p.key} className="card p-4 text-sm"><p className="font-semibold text-ink-900">{p.label} <span className="font-normal text-slate-500">up to {p.max} points</span></p><p className="mt-1 text-slate-600">{p.text}</p></li>)}</ul>
          <p className="text-sm text-slate-500">Setup effort and reliability are ToolStack's own estimates, not user reviews. Prices and integrations come from vendors' public pages, with a source link on every label.</p>
        </Section>

        <Section id="evidence" title="Why it matters">
          <p>As of May 3, 2026, 19.8% of U.S. businesses used AI, according to the Census Bureau. Use rises with firm size: 18% of firms with 1 to 4 employees used AI in late 2025 and early 2026, against 31% of firms with 250 or more. Small firms also expect to add the least (21% within six months, against 40% for the largest).</p>
          <p>The most common reason firms give for not using AI is that it is "not applicable to this business" (65%), followed by a lack of knowledge of what AI can do (22%) and privacy or security concerns (20%). ToolStack is built for those three: it shows which tools apply to the work you described, explains them in plain words, and puts data and cancellation terms on every tool.</p>
          <div className="grid gap-4 lg:grid-cols-2"><SizeChart /><BarrierChart /></div>
          <ul className="space-y-1.5 text-sm">{Object.values(SOURCES).map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="text-brand-700 underline">{s.label}</a></li>)}</ul>
        </Section>

        <Section id="privacy" title="Privacy and terms">
          <ul className="list-disc space-y-2 pl-5">
            <li>There are no accounts. Your description, plan and pilot progress are saved in this browser only. Clearing your browser data removes them.</li>
            <li>When you ask the advisor something, your message is sent to our server and, if an AI service is set up, to that AI provider to produce the answer. It is not stored on our server. The provider's own terms apply.</li>
            <li>Please leave out passwords, banking details, tax IDs, and customer or employee personal information.</li>
            <li>ToolStack does not sell, operate or endorse the tools it lists and earns nothing from vendors. Your use of any tool is governed by that vendor's terms.</li>
            <li>Scores and estimates are general information, not financial, legal or professional advice. Confirm prices, terms and features with each vendor before you buy.</li>
            <li>ToolStack is provided as is, without warranties of any kind. We do our best to keep data safe but cannot guarantee it.</li>
          </ul>
        </Section>
      </div>
    </Wrap>
  )
}
