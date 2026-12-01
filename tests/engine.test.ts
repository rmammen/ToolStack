import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rank, buildStack, typeKey, type Profile, type Tool } from '../src/lib/engine.ts'

const PROFILE: Profile = { businessName: 'Test Salon', businessType: 'salon', problems: ['scheduling', 'marketing_content', 'invoicing'], software: ['Square', 'Instagram'], budget: 100, employees: 4 }

const tools: Tool[] = JSON.parse(readFileSync(new URL('../src/data/tools.json', import.meta.url), 'utf8')).tools

test('scores are deterministic and within 0-100', () => {
  const a = rank(tools, PROFILE), b = rank(tools, PROFILE)
  assert.deepEqual(a.map(x => [x.tool.id, x.score]), b.map(x => [x.tool.id, x.score]))
  for (const s of a) {
    assert.ok(s.score >= 0 && s.score <= 100, `${s.tool.id} ${s.score}`)
    assert.equal(s.score, s.breakdown.reduce((n, x) => n + x.points, 0))
    for (const b of s.breakdown) assert.ok(b.points <= b.max)
  }
})

test('unknown price is flagged, not invented', () => {
  const s = rank(tools, PROFILE).find(x => x.tool.pricing.startingMonthly === null)!
  assert.ok(s.flags.includes('Price Not Verified'))
})

test('stack covers the chosen problems and stays under budget on known costs', () => {
  const st = buildStack(rank(tools, PROFILE), PROFILE)
  assert.ok(st.picks.length >= 3)
  assert.ok(st.picks.some(p => p.problem === 'scheduling'))
  assert.ok(st.knownMonthly <= PROFILE.budget)
})

test('every tool has a source URL', () => {
  for (const t of tools) assert.match(t.pricing.source, /^https:\/\//)
})

test('typed-in business types and problems are scored like built-in ones', () => {
  assert.equal(typeKey('Dog grooming salon'), 'salon')
  assert.equal(typeKey('Food truck'), 'restaurant')
  const custom: Profile = { ...PROFILE, businessType: 'Nail studio', problems: ['Booking appointments'], software: ['Square', 'Vagaro'] }
  const r = rank(tools, custom)
  assert.ok(r[0].breakdown.find(b => b.key === 'fit')!.points > 20)
  assert.ok(buildStack(r, custom).picks.length >= 1)
})

test('tool data has no em dashes', () => {
  assert.ok(!readFileSync(new URL('../src/data/tools.json', import.meta.url), 'utf8').includes('\u2014'))
})

test('a free plan loses price points when the known paid plan is over the budget', () => {
  const base = tools.find(t => t.pricing.startingMonthly === 0)!
  const over: Tool = { ...base, pricing: { ...base.pricing, paidMonthly: 300 } }
  const under: Tool = { ...base, pricing: { ...base.pricing, paidMonthly: 50 } }
  const price = (t: Tool, p: Profile) => rank([t], p)[0].breakdown.find(b => b.key === 'price')!.points
  assert.equal(price(under, PROFILE), 20)
  assert.equal(price(over, PROFILE), 10)
  assert.ok(rank([over], PROFILE)[0].flags.includes('Paid plan over budget'))
  // No penalty when the owner gave no budget: there is nothing of theirs to be over.
  assert.equal(price(over, { ...PROFILE, budgetKnown: false }), 20)
})

test('stack drops the lowest-priority paid tool until the known total fits the budget', () => {
  const paid = (id: string, solves: string[], price: number): Tool => ({ ...tools[0], id, name: id, solves, businessTypes: ['any'], integrations: [], pricing: { startingMonthly: price, paidMonthly: price, display: 'Paid', source: 'https://x.example' } })
  const free = (id: string, solves: string[]): Tool => ({ ...paid(id, solves, 0), pricing: { startingMonthly: 0, paidMonthly: null, display: 'Free', source: 'https://x.example' } })
  const catalog = [paid('calls', ['missed_calls'], 79), paid('books', ['bookkeeping'], 38), free('posts', ['marketing_content'])]
  const p: Profile = { ...PROFILE, problems: ['missed_calls', 'bookkeeping', 'marketing_content'], budget: 100 }
  const st = buildStack(rank(catalog, p), p)
  assert.deepEqual(st.picks.map(x => x.scored.tool.id), ['calls', 'posts'])
  assert.deepEqual(st.leftOut.map(x => [x.scored.tool.id, x.problem]), [['books', 'bookkeeping']])
  assert.equal(st.knownMonthly, 79)
  assert.ok(!st.overBudget)
  // Nothing is dropped when it already fits, or when the owner gave no budget.
  const roomy = { ...p, budget: 200 }, unknown = { ...p, budgetKnown: false }
  assert.equal(buildStack(rank(catalog, roomy), roomy).leftOut.length, 0)
  assert.equal(buildStack(rank(catalog, unknown), unknown).leftOut.length, 0)
})

test('before dropping for budget, swap to a cheaper tool for the same problem with a known price that fits', () => {
  const make = (id: string, solves: string[], price: number | null): Tool => ({ ...tools[0], id, name: id, solves, businessTypes: ['any'], integrations: [], setup: 3, maturity: 3, pricing: { startingMonthly: price, paidMonthly: price || null, display: 'x', source: 'https://x.example' } })
  const p: Profile = { ...PROFILE, problems: ['missed_calls', 'bookkeeping', 'marketing_content'], software: [], budget: 100 }
  const calls = make('calls', ['missed_calls'], 79), posts = make('posts', ['marketing_content'], 0)
  // books-pro wins bookkeeping on score; books-free is the cheaper alternative that fits the $21 left.
  const pro = { ...make('books-pro', ['bookkeeping'], 38), setup: 1, maturity: 5 }, cheap = make('books-free', ['bookkeeping'], 0)
  const st = buildStack(rank([calls, pro, cheap, posts], p), p)
  assert.deepEqual(st.picks.map(x => x.scored.tool.id), ['calls', 'books-free', 'posts'])
  assert.deepEqual(st.swaps.map(x => [x.problem, x.from.tool.id, x.to.tool.id]), [['bookkeeping', 'books-pro', 'books-free']])
  assert.equal(st.leftOut.length, 0)
  assert.equal(st.knownMonthly, 79)
  // An alternative with an unverified price cannot be shown to fit, so the tool is dropped instead.
  const unverified = make('books-unknown', ['bookkeeping'], null)
  const st2 = buildStack(rank([calls, pro, unverified, posts], p), p)
  assert.equal(st2.swaps.length, 0)
  assert.deepEqual(st2.leftOut.map(x => x.scored.tool.id), ['books-pro'])
})
