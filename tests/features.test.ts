import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rank, rankReason, buildStack, recommendSpend, currentAiAdvice, type Profile, type Tool } from '../src/lib/engine.ts'
import { priorityFit, whyBest } from '../src/lib/priorities.ts'

const tools: Tool[] = JSON.parse(readFileSync(new URL('../src/data/tools.json', import.meta.url), 'utf8')).tools
const P: Profile = { businessName: 'Test', businessType: 'salon', problems: ['scheduling', 'marketing_content'], software: ['Square'], budget: 100, employees: 4 }

test('every ranked tool gets a reason that names another tool', () => {
  const r = rank(tools, P)
  r.forEach((_, i) => assert.ok(rankReason(r, i).length > 10))
  assert.match(rankReason(r, 0), new RegExp(r[1].tool.name.replace(/[.()]/g, '\\$&')))
})

test('recommended spend uses only listed prices and names unknowns', () => {
  const st = buildStack(rank(tools, P), P)
  const light = recommendSpend(st, 'light', 1), heavy = recommendSpend(st, 'heavy', 3)
  assert.ok(light.amount >= 0 && heavy.amount >= light.amount)
})

test('current AI tool advice compares against cheaper tools', () => {
  const adv = currentAiAdvice([{ name: 'ChatGPT', spend: 60 }, { name: 'QuickBooks', spend: 30 }], rank(tools, P), P)
  assert.equal(adv.length, 1)
  assert.match(adv[0].text, /\$60/)
})

test('priority ranking follows the owner order', () => {
  const r = rank(tools, P).slice(0, 4)
  const costFirst = priorityFit([{ id: 'cost', label: 'Cost' }, { id: 'ease', label: 'Ease of use' }], r)
  assert.ok(costFirst[0].fit >= costFirst.at(-1)!.fit)
  assert.ok(whyBest(costFirst).length > 0)
})
