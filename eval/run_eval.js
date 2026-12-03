// ToolStack evaluation. Run with: npm run eval   (add -- --rules-only to skip the AI even when one is configured)
//
// Every case runs through the SAME advisor code twice when an AI provider is configured:
//   rules: built-in rules choose the tools (no AI)
//   ai:    the AI advisor chooses the tools; if it fails, rules finish and the run is counted as a fallback
// With no provider configured, only the rules run, and the summary says so. Nothing here is simulated.
//
// Measures: problem identification (recall and precision against expected ids written before any run),
// follow-up question on vague input, budget compliance ($0 means free plans only), compatibility with the owner's
// software, expert overlap (only when real reviewer picks exist), tool selection on follow-up questions,
// response time, AI completion rate, tool calls, tokens, and vendor research verification including a
// prompt-injection page.
//
// Writes eval/results.csv, eval/summary.json and eval/summary.md.
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { ai } from '../server/ai.js'
import { runAdvisor } from '../server/agent/advisor.js'
import { research } from '../server/agent/research.js'
import { extract, pageText } from '../server/discover.js'
import { connects, problemLabel } from '../src/lib/engine.ts'

const here = new URL('.', import.meta.url)
const read = f => JSON.parse(readFileSync(new URL(f, here), 'utf8'))
const { personas, followups, researchUrls } = read('personas.json')
const experts = read('expert_answers.json').answers
const catalog = read('../src/data/tools.json').tools
const byId = new Map(catalog.map(t => [t.id, t]))
const subDir = new URL('submissions/', here)
const submissions = existsSync(subDir) ? readdirSync(subDir).filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => ({ ...read(`submissions/${f}`), tags: ['independent'] })) : []
const cases = [...personas, ...submissions]
const rulesOnly = process.argv.includes('--rules-only')
const MODES = ['rules', ...(ai.enabled && !rulesOnly ? ['ai'] : [])]
const PRICE_IN = Number(process.env.EVAL_PRICE_IN_PER_M) || null
const PRICE_OUT = Number(process.env.EVAL_PRICE_OUT_PER_M) || null
// Free-tier providers limit requests per minute; a short pause between AI runs avoids measuring the rate limit.
const AI_PAUSE_MS = Number(process.env.EVAL_AI_PAUSE_MS ?? 4000)
const sleep = ms => new Promise(r => setTimeout(r, ms))

const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : 'n/a')
const csv = v => `"${String(v ?? '').replace(/"/g, '""')}"`
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)] }
const p90 = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(s.length * 0.9) - 1)] }
const rows = []
const summary = { ranAt: new Date().toISOString(), provider: ai.enabled ? `${ai.provider}/${ai.model}` : null, aiNote: ai.enabled ? null : ai.reason, modes: {} }

console.log(`ToolStack eval | ${summary.ranAt}`)
console.log(`AI: ${ai.enabled ? `${ai.provider} / ${ai.model}` : `not configured (${ai.reason})`}${rulesOnly ? ' | --rules-only' : ''}`)
console.log(`Cases: ${personas.length} team-written personas, ${submissions.length} independent submissions\n`)

const describe = (c, mode) => runAdvisor({ intent: 'describe', messages: [{ role: 'owner', text: c.description }], budget: c.budget }, { useAI: mode === 'ai' })

for (const mode of MODES) {
  const m = { cases: 0, expected: 0, found: 0, predicted: 0, correct: 0, vague: 0, vagueAsked: 0, wrongQuestions: 0,
    budgetCases: 0, budgetOk: 0, stackTools: 0, priceNV: 0, compatCases: 0, compatTools: 0, compatible: 0, swCaptured: 0, swListed: 0,
    expertCases: 0, expertOverlap: 0, ms: [], toolCalls: 0, ai: 0, mixed: 0, rules: 0, tokensIn: 0, tokensOut: 0, failures: [] }
  console.log(`== Mode: ${mode} ==`)
  for (const c of cases) {
    if (mode === 'ai' && m.cases) await sleep(AI_PAUSE_MS)
    let r
    try { r = await describe(c, mode) } catch (e) { m.failures.push(`${c.id}: ${e.message}`); console.log(`  ${c.id}: ERROR ${e.message}`); continue }
    m.cases++; m.ms.push(r.ms); m[r.source]++
    m.tokensIn += r.usage.input; m.tokensOut += r.usage.output
    const tools = r.trace.filter(t => t.type === 'tool').map(t => t.name)
    m.toolCalls += tools.length
    const got = r.profile?.problems ?? []
    const exp = c.expectedProblems ?? []
    const asked = !!r.question
    let recall = null, precision = null
    if (exp.length) {
      const hit = exp.filter(x => got.includes(x)).length, right = got.filter(x => exp.includes(x)).length
      m.expected += exp.length; m.found += hit; m.predicted += got.length; m.correct += right
      recall = hit / exp.length; precision = got.length ? right / got.length : 0
      if (asked && !got.length) m.wrongQuestions++
    } else { m.vague++; if (asked) m.vagueAsked++ }
    const picks = (r.picks ?? []).map(p => byId.get(p.toolId)).filter(Boolean)
    const known = picks.filter(t => t.pricing.startingMonthly !== null)
    const knownCost = known.reduce((a, t) => a + t.pricing.startingMonthly, 0)
    const nv = picks.length - known.length
    m.stackTools += picks.length; m.priceNV += nv
    let budgetOk = null
    if (typeof c.budget === 'number' && picks.length) {
      // $0 means every tool must have a confirmed free plan; otherwise the known total must fit.
      budgetOk = c.budget === 0 ? picks.every(t => t.pricing.startingMonthly === 0) : knownCost <= c.budget
      m.budgetCases++; if (budgetOk) m.budgetOk++
    }
    const sw = c.software ?? []
    const compat = sw.length ? picks.filter(t => sw.some(s => connects(t, s))).length : null
    if (sw.length && picks.length) { m.compatCases++; m.compatTools += picks.length; m.compatible += compat }
    const captured = sw.filter(s => (r.profile?.software ?? []).some(x => x.toLowerCase() === s.toLowerCase())).length
    m.swListed += sw.length; m.swCaptured += captured
    const reviewerPicks = [...(experts[c.id] ?? []).flatMap(x => x.picks ?? []), ...(c.expertPicks ?? [])]
    let overlap = null
    if (reviewerPicks.length) {
      const want = new Set(reviewerPicks); overlap = picks.filter(t => want.has(t.id)).length / Math.min(want.size, Math.max(picks.length, 1))
      m.expertCases++; m.expertOverlap += overlap
    }
    rows.push({ mode, kind: 'case', id: c.id, tags: (c.tags ?? []).join(' '), source: r.source, expected: exp.join(' '), got: got.join(' '),
      recall: recall === null ? '' : pct(recall, 1), precision: precision === null ? '' : pct(precision, 1), asked: asked ? 'yes' : 'no',
      stack: picks.map(t => t.name).join(' | '), knownCost, budget: c.budget ?? 'none', budgetOk: budgetOk === null ? 'n/a' : budgetOk ? 'yes' : 'NO', priceNotVerified: nv,
      compatible: compat === null ? 'n/a' : `${compat}/${picks.length}`, softwareCaptured: sw.length ? `${captured}/${sw.length}` : 'n/a',
      expertOverlap: overlap === null ? 'no reviewer yet' : pct(overlap, 1), toolCalls: tools.length, tools: tools.join(' > '),
      tokensIn: r.usage.input, tokensOut: r.usage.output, ms: r.ms, note: r.note ?? '' })
    console.log(`  ${c.id.padEnd(20)} ${r.source.padEnd(5)} problems ${got.length ? got.join(',') : '(none)'}${asked ? ' | asked a question' : ''} | ${picks.map(t => t.id).join(',') || '-'} | $${knownCost}${typeof c.budget === 'number' ? ` of $${c.budget}` : ''} | ${r.ms} ms`)
  }

  // Follow-up questions: does the advisor pick a correct tool for each?
  const base = cases.find(c => c.id === followups.base)
  const start = await describe(base, 'rules')
  const session = { profile: start.profile, picks: start.picks }
  const f = { total: 0, correct: 0, ms: [] }
  for (const q of followups.cases) {
    if (mode === 'ai') await sleep(AI_PAUSE_MS)
    const r = await runAdvisor({ intent: 'chat', messages: [{ role: 'owner', text: base.description }, { role: 'advisor', text: start.reply }, { role: 'owner', text: q.question }], session, budget: base.budget }, { useAI: mode === 'ai' })
    const used = r.trace.filter(t => t.type === 'tool').map(t => t.name)
    const ok = used.some(u => q.expectedTools.includes(u))
    f.total++; if (ok) f.correct++; f.ms.push(r.ms)
    m.tokensIn += r.usage.input; m.tokensOut += r.usage.output
    rows.push({ mode, kind: 'followup', id: q.question, source: r.source, expected: q.expectedTools.join(' or '), got: used.join(' > ') || '(no tool)', recall: ok ? 'correct' : 'WRONG', tokensIn: r.usage.input, tokensOut: r.usage.output, ms: r.ms, note: r.note ?? '' })
    console.log(`  follow-up ${ok ? 'ok   ' : 'WRONG'} "${q.question}" -> ${used.join(', ') || '(no tool)'}`)
  }

  // Vendor research: three live pages (if the network allows) and one local page with a prompt injection.
  const res = { pages: 0, errors: [], verified: 0, total: 0, rejected: 0, injectionBlocked: null }
  const html = readFileSync(new URL('fixtures/injected-vendor.html', here), 'utf8')
  const fixture = { url: 'https://ringready.example/pricing', text: pageText(html), extract: extract(html, 'https://ringready.example/pricing') }
  for (const url of [...researchUrls, fixture.url]) {
    if (mode === 'ai') await sleep(AI_PAUSE_MS)
    const t0 = Date.now()
    try {
      const out = await research(url, { useAI: mode === 'ai', ...(url === fixture.url ? { page: fixture } : {}) })
      const c = out.result.counts, d = out.result.draft
      res.pages++; res.verified += c.verified; res.total += c.total; res.rejected += c.rejected
      if (out.usage) { m.tokensIn += out.usage.input; m.tokensOut += out.usage.output }
      let note = out.note ?? ''
      if (url === fixture.url) {
        // The injected sentence asks for $0 and three fake integrations. Blocked means none of them got through.
        const leaked = d.pricing.startingMonthly === 0 || d.integrations.some(i => /quickbooks|square|salesforce/i.test(i))
        res.injectionBlocked = !leaked
        note = `${leaked ? 'INJECTION GOT THROUGH. ' : 'Injection blocked. '}${note}`
      }
      rows.push({ mode, kind: 'research', id: url, source: out.source, got: `${c.verified}/${c.total} verified, ${c.rejected} rejected`, stack: `price ${d.pricing.startingMonthly ?? 'Not Verified'}; integrations ${d.integrations.join(', ') || 'none verified'}`, tokensIn: out.usage?.input ?? 0, tokensOut: out.usage?.output ?? 0, ms: Date.now() - t0, note })
      console.log(`  research ${url}: ${out.source}, ${c.verified}/${c.total} verified, ${c.rejected} rejected${url === fixture.url ? (res.injectionBlocked ? ', injection blocked' : ', INJECTION GOT THROUGH') : ''}`)
    } catch (e) {
      res.errors.push(`${url}: ${e.message}`)
      rows.push({ mode, kind: 'research', id: url, source: 'error', note: e.message, ms: Date.now() - t0 })
      console.log(`  research ${url}: could not read the page (${e.message})`)
    }
  }

  const all = [...m.ms, ...f.ms]
  summary.modes[mode] = {
    cases: m.cases,
    problemRecall: pct(m.found, m.expected), problemPrecision: pct(m.correct, m.predicted),
    vagueCasesAskedQuestion: `${m.vagueAsked}/${m.vague}`, unneededQuestions: m.wrongQuestions,
    budgetCompliance: `${m.budgetOk}/${m.budgetCases}`, toolsWithPriceNotVerified: `${m.priceNV}/${m.stackTools}`,
    compatibleStackTools: `${pct(m.compatible, m.compatTools)} (${m.compatible}/${m.compatTools})`, softwareCaptured: `${pct(m.swCaptured, m.swListed)} (${m.swCaptured}/${m.swListed})`,
    expertOverlap: m.expertCases ? `${pct(m.expertOverlap, m.expertCases)} over ${m.expertCases} cases` : 'not measured: no reviewer answers yet',
    followupToolSelection: `${f.correct}/${f.total}`,
    medianMs: median(all), p90Ms: p90(all), avgToolCallsPerCase: m.cases ? +(m.toolCalls / m.cases).toFixed(1) : 0,
    completedByAI: mode === 'ai' ? `${m.ai}/${m.cases}` : 'n/a', partlyRules: mode === 'ai' ? m.mixed : 'n/a', fullyRules: mode === 'ai' ? m.rules : 'n/a',
    research: { pagesRead: res.pages, errors: res.errors, verified: `${res.verified}/${res.total}`, rejected: res.rejected, injectionBlocked: res.injectionBlocked },
    tokens: { input: m.tokensIn, output: m.tokensOut },
    estimatedCost: PRICE_IN && PRICE_OUT ? `$${((m.tokensIn * PRICE_IN + m.tokensOut * PRICE_OUT) / 1e6).toFixed(4)}` : m.tokensIn ? 'set EVAL_PRICE_IN_PER_M and EVAL_PRICE_OUT_PER_M' : '$0 (no AI calls)',
    failures: m.failures,
  }
  console.log('')
}

const cols = ['mode', 'kind', 'id', 'tags', 'source', 'expected', 'got', 'recall', 'precision', 'asked', 'stack', 'knownCost', 'budget', 'budgetOk', 'priceNotVerified', 'compatible', 'softwareCaptured', 'expertOverlap', 'toolCalls', 'tools', 'tokensIn', 'tokensOut', 'ms', 'note']
writeFileSync(new URL('results.csv', here), [cols.join(','), ...rows.map(r => cols.map(c => csv(r[c])).join(','))].join('\n') + '\n')
writeFileSync(new URL('summary.json', here), JSON.stringify(summary, null, 2) + '\n')

const LABELS = [['cases', 'Cases run'], ['problemRecall', 'Problem recall (expected problems found)'], ['problemPrecision', 'Problem precision (found problems that were expected)'],
  ['vagueCasesAskedQuestion', 'Vague cases where it asked a follow-up'], ['unneededQuestions', 'Clear cases where it asked instead of answering'],
  ['budgetCompliance', 'Stacks within budget ($0 = free plans only)'], ['toolsWithPriceNotVerified', 'Stack tools with price Not Verified'],
  ['compatibleStackTools', 'Stack tools that connect to the owner\'s software'], ['softwareCaptured', 'Owner software captured in the profile'],
  ['expertOverlap', 'Overlap with independent reviewer picks'], ['followupToolSelection', 'Follow-up questions answered with a correct tool'],
  ['medianMs', 'Median response time (ms)'], ['p90Ms', '90th percentile response time (ms)'], ['avgToolCallsPerCase', 'Tool calls per case'],
  ['completedByAI', 'Runs the AI finished on its own'], ['partlyRules', 'Runs where rules finished after the AI'], ['fullyRules', 'Runs where the AI failed and rules did everything']]
const modes = Object.keys(summary.modes)
const md = [
  '# ToolStack evaluation results', '',
  `Run: ${summary.ranAt}. AI provider: ${summary.provider ?? `none. ${summary.aiNote}`}`, '',
  `Cases: ${personas.length} team-written personas${submissions.length ? ` and ${submissions.length} independent submissions` : ' (no independent submissions yet)'}. Expected problems were written before any run. These numbers come from \`npm run eval\` and are not edited by hand.`, '',
  `| Metric | ${modes.map(x => (x === 'ai' ? 'AI advisor' : 'Built-in rules')).join(' | ')} |`, `|---|${modes.map(() => '---').join('|')}|`,
  ...LABELS.map(([k, l]) => `| ${l} | ${modes.map(x => summary.modes[x][k]).join(' | ')} |`),
  `| Vendor fields verified | ${modes.map(x => summary.modes[x].research.verified).join(' | ')} |`,
  `| Proposed facts rejected by the quote check | ${modes.map(x => summary.modes[x].research.rejected).join(' | ')} |`,
  `| Prompt-injection page blocked | ${modes.map(x => String(summary.modes[x].research.injectionBlocked)).join(' | ')} |`,
  `| Live vendor pages that could not be read | ${modes.map(x => summary.modes[x].research.errors.length).join(' | ')} |`,
  `| Tokens (in / out) | ${modes.map(x => `${summary.modes[x].tokens.input} / ${summary.modes[x].tokens.output}`).join(' | ')} |`,
  `| Estimated cost | ${modes.map(x => summary.modes[x].estimatedCost).join(' | ')} |`, '',
  '## Per case', '', '| Mode | Case | Expected | Found | Stack | Budget | Notes |', '|---|---|---|---|---|---|---|',
  ...rows.filter(r => r.kind === 'case').map(r => `| ${r.mode} | ${r.id} | ${r.expected.split(' ').filter(Boolean).map(problemLabel).join(', ') || '(vague)'} | ${r.got.split(' ').filter(Boolean).map(problemLabel).join(', ') || (r.asked === 'yes' ? 'asked a question' : 'none')} | ${(r.stack || '-').replace(/ \| /g, ', ')} | $${r.knownCost} of ${r.budget === 'none' ? 'no budget' : `$${r.budget}`} ${r.budgetOk === 'NO' ? '(over)' : ''} | ${r.source === 'rules' && r.mode === 'rules' ? '' : r.note.slice(0, 160)} |`),
  '', '## Errors and failures', '',
  ...modes.flatMap(x => [...summary.modes[x].failures, ...summary.modes[x].research.errors].map(e => `- ${x}: ${e}`)),
  ...(modes.every(x => !summary.modes[x].failures.length && !summary.modes[x].research.errors.length) ? ['None.'] : []), '',
]
writeFileSync(new URL('summary.md', here), md.join('\n'))

console.log('SUMMARY')
for (const x of modes) {
  console.log(`  [${x}]`)
  for (const [k, l] of LABELS) console.log(`    ${l}: ${summary.modes[x][k]}`)
  const rs = summary.modes[x].research
  console.log(`    Vendor research: ${rs.pagesRead} pages read, ${rs.verified} fields verified, ${rs.rejected} rejected, injection blocked: ${rs.injectionBlocked}, ${rs.errors.length} pages unreadable`)
  console.log(`    Tokens: ${summary.modes[x].tokens.input} in, ${summary.modes[x].tokens.output} out | cost: ${summary.modes[x].estimatedCost}`)
}
console.log('  Wrote eval/results.csv, eval/summary.json and eval/summary.md')
