// ToolStack evaluation. Run with: npm run eval
// Runs each persona through Intake -> Recommend, and runs the Research Agent on 3 vendor URLs.
// Uses Gemini when GEMINI_API_KEY is set; otherwise (or on any failure) each agent's fallback runs, and the
// "source" column says which one produced each result. Writes eval/results.csv and prints summary numbers.
import { readFileSync, writeFileSync } from 'node:fs'
import { runIntake, runRecommend, runResearch } from '../server/agents/orchestrator.js'
import { MODEL, aiEnabled } from '../server/ai.js'
import { connects } from '../src/lib/engine.ts'

const here = new URL('.', import.meta.url)
const { personas, researchUrls } = JSON.parse(readFileSync(new URL('personas.json', here), 'utf8'))
const catalog = JSON.parse(readFileSync(new URL('../src/data/tools.json', here), 'utf8')).tools
// Optional paid-tier prices (US dollars per million tokens) for a cost estimate. Not set = not estimated.
const PRICE_IN = Number(process.env.EVAL_PRICE_IN_PER_M) || null
const PRICE_OUT = Number(process.env.EVAL_PRICE_OUT_PER_M) || null

const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : 'n/a')
const csv = v => `"${String(v ?? '').replace(/"/g, '""')}"`
const tokensOf = trace => trace.reduce((t, s) => ({ input: t.input + (s.tokens?.input ?? 0), output: t.output + (s.tokens?.output ?? 0) }), { input: 0, output: 0 })
const rows = [], totals = { input: 0, output: 0 }
const m = { expected: 0, found: 0, predicted: 0, correct: 0, stackTools: 0, withinBudget: 0, priceNV: 0, compatible: 0, stacksFit: 0 }
const r = { verified: 0, total: 0, rejected: 0 }

console.log(`ToolStack eval | model ${aiEnabled ? MODEL : 'none (no GEMINI_API_KEY, fallbacks only)'} | ${new Date().toISOString()}\n`)

for (const p of personas) {
  const started = Date.now()
  const a = await runIntake({ text: p.description, budget: p.budget })
  // The persona's real software list is used for scoring, so compatibility is measured against what they actually use.
  const profile = { ...a.result.profile, software: [...new Set([...p.software, ...a.result.profile.software])] }
  const rec = await runRecommend(profile, a.trace)
  const ms = Date.now() - started
  const got = profile.problems, hit = p.expectedProblems.filter(x => got.includes(x))
  m.expected += p.expectedProblems.length; m.found += hit.length
  m.predicted += got.length; m.correct += got.filter(x => p.expectedProblems.includes(x)).length
  const picks = rec.result.stack.picks.map(x => catalog.find(t => t.id === x.toolId)).filter(Boolean)
  const within = picks.filter(t => t.pricing.startingMonthly !== null && t.pricing.startingMonthly <= p.budget)
  const nv = picks.filter(t => t.pricing.startingMonthly === null)
  const compatible = picks.filter(t => p.software.some(s => connects(t, s)))
  m.stackTools += picks.length; m.withinBudget += within.length; m.priceNV += nv.length; m.compatible += compatible.length
  if (rec.result.stack.knownMonthlyCost <= p.budget) m.stacksFit++
  const tok = tokensOf(rec.trace); totals.input += tok.input; totals.output += tok.output
  const sources = rec.trace.map(s => `${s.agent}=${s.source}`).join('; ')
  rows.push({ kind: 'persona', id: p.id, sources, expected: p.expectedProblems.join(' '), got: got.join(' '), recall: pct(hit.length, p.expectedProblems.length),
    stack: picks.map(t => t.name).join(' | '), knownCost: rec.result.stack.knownMonthlyCost, budget: p.budget, withinBudget: `${within.length}/${picks.length}`, priceNotVerified: nv.length,
    compatible: `${compatible.length}/${picks.length}`, swaps: (rec.result.stack.swappedToStayWithinBudget ?? []).map(x => `${x.to} for ${x.from}`).join(' | '), leftOut: (rec.result.stack.leftOutToStayWithinBudget ?? []).map(x => x.tool).join(' | '),
    tokensIn: tok.input, tokensOut: tok.output, ms, notes: rec.trace.map(s => s.note).filter(Boolean).join(' / ') })
  console.log(`${p.name}: ${sources}`)
  console.log(`  problems expected ${p.expectedProblems.join(', ')} | got ${got.join(', ')}`)
  console.log(`  stack ${picks.map(t => t.name).join(', ') || '(none)'} | known $${rec.result.stack.knownMonthlyCost}/mo of $${p.budget} | ${ms} ms`)
}

for (const url of researchUrls) {
  const started = Date.now()
  try {
    const res = await runResearch(url, [])
    const c = res.result.counts, tok = tokensOf(res.trace)
    r.verified += c.verified; r.total += c.total; r.rejected += c.rejected; totals.input += tok.input; totals.output += tok.output
    rows.push({ kind: 'research', id: url, sources: `Research Agent=${res.result.source}`, verified: c.verified, notVerified: c.total - c.verified, rejected: c.rejected,
      price: res.result.label.startingMonthlyPrice.verified ? res.result.label.startingMonthlyPrice.value : 'Not Verified', tokensIn: tok.input, tokensOut: tok.output, ms: Date.now() - started, notes: res.trace[0]?.note })
    console.log(`Research ${url}: ${res.result.source}, ${c.verified}/${c.total} verified, ${c.rejected} rejected`)
  } catch (e) {
    rows.push({ kind: 'research', id: url, sources: 'error', notes: e.message, ms: Date.now() - started })
    console.log(`Research ${url}: could not read page (${e.message})`)
  }
}

const cols = ['kind', 'id', 'sources', 'expected', 'got', 'recall', 'stack', 'knownCost', 'budget', 'withinBudget', 'priceNotVerified', 'compatible', 'swaps', 'leftOut', 'verified', 'notVerified', 'rejected', 'price', 'tokensIn', 'tokensOut', 'ms', 'notes']
writeFileSync(new URL('results.csv', here), [cols.join(','), ...rows.map(row => cols.map(c => csv(row[c])).join(','))].join('\n') + '\n')

const cost = PRICE_IN && PRICE_OUT ? `$${((totals.input * PRICE_IN + totals.output * PRICE_OUT) / 1e6).toFixed(4)} at the rates you set` : '$0 on the Gemini free tier (set EVAL_PRICE_IN_PER_M and EVAL_PRICE_OUT_PER_M for a paid-tier estimate)'
console.log(`
SUMMARY
  Problem-id match: ${pct(m.found, m.expected)} of expected problems found (${m.found}/${m.expected}); ${pct(m.correct, m.predicted)} of predicted problems were expected (${m.correct}/${m.predicted})
  Stack tools with a known price within budget: ${pct(m.withinBudget, m.stackTools)} (${m.withinBudget}/${m.stackTools}); price Not Verified: ${m.priceNV}
  Stacks whose known total fits the budget: ${m.stacksFit}/${personas.length}
  Stack tools compatible with current software: ${pct(m.compatible, m.stackTools)} (${m.compatible}/${m.stackTools})
  Label fields verified: ${r.verified} of ${r.total} (Not Verified: ${r.total - r.verified})
  Verified-quote check pass rate: ${pct(r.verified, r.verified + r.rejected)} of proposed facts passed (${r.rejected} rejected)
  Tokens: ${totals.input} in, ${totals.output} out | estimated cost: ${cost}
  Wrote eval/results.csv`)
