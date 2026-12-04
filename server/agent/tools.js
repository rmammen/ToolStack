// The ToolStack Advisor's tools. The model decides WHICH tool to call and when; every tool runs deterministic code.
// Scores, prices, budget math, compatibility, quote verification and the pilot plan never come from the model.
// Each tool returns { result, summary }: result goes back to the model, summary is a one-line note for the trace.
import { readFileSync } from 'node:fs'
import { alternatives, buildStack, connects, problemLabel, resolveRanking, solvesProblem, summarize } from '../../src/lib/engine.ts'
import { pilotPlan } from '../../src/lib/pilot.ts'
import { PROFILE_PARAMS, cleanProfile } from './profile.js'
import { research } from './research.js'

export const catalog = JSON.parse(readFileSync(new URL('../../src/data/tools.json', import.meta.url), 'utf8')).tools
const byId = new Map(catalog.map(t => [t.id, t]))
const priceText = t => (t.pricing.startingMonthly === null ? 'Not Verified' : t.pricing.display)
const budgetText = p => (p.budgetKnown === false ? 'not given' : `$${p.budget} a month`)
const list = a => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`)

// ---------- session state ----------
// Everything in a session comes from the browser, so keep only expected fields and sizes, and only catalog tool ids.
export function sanitizeProfile(p) {
  if (!p || typeof p !== 'object') return null
  const str = (s, n) => String(s ?? '').trim().slice(0, n)
  const arr = (a, n, len) => (Array.isArray(a) ? [...new Set(a.map(x => str(x, len)).filter(Boolean))].slice(0, n) : [])
  const budget = Number(p.budget)
  const problems = arr(p.problems, 8, 60)
  if (!problems.length) return null
  return {
    businessName: str(p.businessName, 80) || 'your business', businessType: str(p.businessType, 60), problems, software: arr(p.software, 12, 40),
    budget: Number.isFinite(budget) && budget >= 0 ? Math.min(budget, 100_000) : 0, budgetKnown: p.budgetKnown !== false && Number.isFinite(budget),
    employees: Number.isInteger(p.employees) && p.employees > 0 ? Math.min(p.employees, 5000) : 1,
  }
}
export const sanitizePicks = picks => (Array.isArray(picks) ? picks : [])
  .filter(x => x && byId.has(String(x.toolId))).slice(0, 6).map(x => ({ problem: String(x.problem ?? '').slice(0, 60), toolId: String(x.toolId) }))

export function newState({ session = {}, ownerText = '', budgetField = null } = {}) {
  const profile = sanitizeProfile(session.profile)
  return {
    profile, intake: null, ownerText, budgetField,
    picks: profile ? sanitizePicks(session.picks) : [],
    approval: session.approval && Array.isArray(session.approval.toolIds) ? { toolIds: session.approval.toolIds.filter(id => byId.has(id)), approvedAt: String(session.approval.approvedAt ?? '') } : null,
    out: {}, // what changed this run: profile, picks, question, compare, research, pilot
  }
}

const ranking = s => resolveRanking(catalog, s.profile).ranked
const pickTools = s => s.picks.map(x => byId.get(x.toolId)).filter(Boolean)
const needProfile = { result: { error: 'No business profile yet. Call save_business_profile first.' }, summary: 'Needed a business profile first' }

function stackReport(s) {
  const tools = pickTools(s), sum = summarize(tools, s.profile)
  return {
    picks: s.picks.map(x => { const t = byId.get(x.toolId); return { problem: problemLabel(x.problem), toolId: t.id, tool: t.name, price: priceText(t), priceVerified: t.pricing.startingMonthly !== null } }),
    knownMonthlyCost: sum.knownMonthly, budget: budgetText(s.profile), overBudget: sum.overBudget,
    toolsWithPriceNotVerified: sum.unknownPrice, connectsToOwnerSoftware: sum.softwareLinks,
    problemsNotCovered: sum.uncovered.map(problemLabel),
  }
}

// ---------- tools ----------
export const TOOLS = {
  save_business_profile: {
    description: "Save the owner's business profile from what they wrote: business type, problems (mapped to ToolStack problem ids), software they use, team size, a budget only if they stated one, tasks with hours, and every assumption you made. Call this first when the owner describes their business or adds details. Code checks the profile; the result says what is still missing.",
    parameters: PROFILE_PARAMS,
    label: () => 'Read your description and built a business profile',
    run(args, s) {
      const c = cleanProfile(args ?? {}, s.ownerText, s.budgetField)
      if (!c.profile.problems.length) return { result: { error: 'No problems found. Ask the owner what takes up their time, using ask_owner.' }, summary: 'Found no problems to solve' }
      s.profile = c.profile; s.intake = { tasks: c.tasks, assumptions: c.assumptions, employeesStated: c.employeesStated }
      s.picks = []; s.approval = null
      s.out.profile = true
      const missing = [...(c.profile.budgetKnown ? [] : ['budget (the owner did not give one; do not guess)']), ...(c.profile.software.length ? [] : ['current software'])]
      return { result: { profile: c.profile, problems: c.profile.problems.map(problemLabel), tasks: c.tasks, missing }, summary: `Found ${c.profile.problems.length} challenges: ${c.profile.problems.map(problemLabel).join(', ')}` }
    },
  },

  ask_owner: {
    description: 'Ask the owner ONE short follow-up question when you cannot continue without their answer (for example, the description names no problem to solve). Give 2 to 5 short answer options. After calling this, stop and wait.',
    parameters: { type: 'object', properties: { question: { type: 'string' }, options: { type: 'array', items: { type: 'string' } } }, required: ['question'] },
    label: () => 'Asked you a follow-up question',
    run(args, s) {
      const question = String(args?.question ?? '').replace(/\s*—\s*/g, ', ').trim().slice(0, 240)
      if (!question) return { result: { error: 'Question was empty' }, summary: 'Empty question' }
      const options = (Array.isArray(args.options) ? args.options : []).map(o => String(o).trim().slice(0, 60)).filter(Boolean).slice(0, 5)
      s.out.question = { question, options }
      return { result: { asked: true, instruction: 'Stop now. The owner will answer.' }, summary: question }
    },
  },

  rank_tools: {
    description: "Rank the ToolStack catalog for this owner with the fixed scoring engine (business fit 35, pricing 20, integrations 20, setup ease 15, reliability 10). Give a problem id to get the best alternatives for just that problem. Returns scores with the reason for each part.",
    parameters: { type: 'object', properties: { problem: { type: 'string', description: 'Optional problem id or the owner\'s words for one problem' } } },
    label: a => (a?.problem ? `Ranked the alternatives for ${problemLabel(a.problem).toLowerCase()}` : `Scored all ${catalog.length} tools for your business`),
    run(args, s) {
      if (!s.profile) return needProfile
      const ranked = ranking(s)
      const rows = (args?.problem ? alternatives(ranked, args.problem, undefined, 5) : ranked.slice(0, 8))
        .map((r, i) => ({ rank: i + 1, toolId: r.tool.id, tool: r.tool.name, score: r.score, price: priceText(r.tool), breakdown: r.breakdown.map(b => `${b.label} ${b.points}/${b.max}: ${b.reason}`) }))
      return { result: { tools: rows }, summary: rows.slice(0, 3).map(r => `${r.tool} ${r.score}`).join(', ') || 'No matching tools' }
    },
  },

  build_stack: {
    description: "Propose the stack: the best tool for each of the owner's problems (up to 4), kept within their budget by swapping to a cheaper tool for the same problem or leaving one out. Returns the picks, known monthly cost, Not Verified prices, swaps and left-out tools.",
    parameters: { type: 'object', properties: {} },
    label: () => 'Built a stack that fits your budget',
    run(_a, s) {
      if (!s.profile) return needProfile
      const { ranked, spend } = resolveRanking(catalog, s.profile)
      const st = buildStack(ranked, s.profile.budgetKnown === false ? { ...s.profile, budget: spend.amount } : s.profile)
      s.picks = st.picks.map(x => ({ problem: x.problem, toolId: x.scored.tool.id })); s.out.picks = true
      const report = {
        ...stackReport(s),
        scores: Object.fromEntries(st.picks.map(x => [x.scored.tool.name, x.scored.score])),
        swappedToStayWithinBudget: st.swaps.map(x => `${x.to.tool.name} instead of ${x.from.tool.name} for ${problemLabel(x.problem).toLowerCase()}`),
        leftOutToStayWithinBudget: st.leftOut.map(x => `${x.scored.tool.name} (${problemLabel(x.problem).toLowerCase()})`),
      }
      return { result: report, summary: `${st.picks.map(x => x.scored.tool.name).join(', ') || 'No tools'}; known cost $${report.knownMonthlyCost} a month` }
    },
  },

  swap_tool: {
    description: 'Put a different catalog tool in the stack for one problem, when the owner asks to replace or add a tool. Code checks that the tool solves that problem and reports the new cost against the budget.',
    parameters: { type: 'object', properties: { problem: { type: 'string', description: 'Problem id' }, toolId: { type: 'string' } }, required: ['problem', 'toolId'] },
    label: a => `Swapped in ${byId.get(a?.toolId)?.name ?? 'a tool'}`,
    run(args, s) {
      if (!s.profile) return needProfile
      const t = byId.get(args?.toolId)
      if (!t) return { result: { error: 'Unknown tool id. Use rank_tools to find ids.' }, summary: 'Unknown tool' }
      const problem = s.profile.problems.find(p => p === args.problem) ?? s.profile.problems.find(p => solvesProblem(t, p))
      if (!problem || !solvesProblem(t, problem)) return { result: { error: `${t.name} does not solve that problem in our data.` }, summary: `${t.name} does not fit that problem` }
      s.picks = [...s.picks.filter(x => x.problem !== problem && x.toolId !== t.id), { problem, toolId: t.id }]
      s.picks.sort((a, b) => s.profile.problems.indexOf(a.problem) - s.profile.problems.indexOf(b.problem))
      s.out.picks = true; s.approval = null
      const r = stackReport(s)
      return { result: r, summary: `${t.name} now covers ${problemLabel(problem).toLowerCase()}; known cost $${r.knownMonthlyCost} a month` }
    },
  },

  remove_tool: {
    description: 'Remove a tool from the stack when the owner asks.',
    parameters: { type: 'object', properties: { toolId: { type: 'string' } }, required: ['toolId'] },
    label: a => `Removed ${byId.get(a?.toolId)?.name ?? 'a tool'}`,
    run(args, s) {
      if (!s.profile) return needProfile
      if (!s.picks.some(x => x.toolId === args?.toolId)) return { result: { error: 'That tool is not in the stack.' }, summary: 'Tool not in stack' }
      s.picks = s.picks.filter(x => x.toolId !== args.toolId); s.out.picks = true; s.approval = null
      return { result: stackReport(s), summary: `Removed ${byId.get(args.toolId).name}` }
    },
  },

  check_budget: {
    description: "Add up the known monthly cost of the current stack (or of the tool ids given) and compare it with the owner's budget. Also lists cheaper alternatives with a known price for each paid tool.",
    parameters: { type: 'object', properties: { toolIds: { type: 'array', items: { type: 'string' } } } },
    label: () => 'Checked the cost against your budget',
    run(args, s) {
      if (!s.profile) return needProfile
      const ids = Array.isArray(args?.toolIds) && args.toolIds.length ? args.toolIds : s.picks.map(x => x.toolId)
      const tools = ids.map(id => byId.get(id)).filter(Boolean)
      const sum = summarize(tools, s.profile), ranked = ranking(s)
      const cheaper = tools.filter(t => (t.pricing.startingMonthly ?? 0) > 0).map(t => ({
        tool: t.name, price: priceText(t),
        // Compare realistic prices: a free plan whose known paid plan costs more is not "cheaper".
        cheaperOptions: ranked.filter(r => r.tool.id !== t.id && r.tool.pricing.startingMonthly !== null && (r.tool.pricing.paidMonthly ?? r.tool.pricing.startingMonthly) < t.pricing.startingMonthly && s.profile.problems.some(p => solvesProblem(t, p) && solvesProblem(r.tool, p)))
          .slice(0, 3).map(r => ({ toolId: r.tool.id, tool: r.tool.name, price: priceText(r.tool), score: r.score })),
      }))
      const result = { tools: tools.map(t => ({ tool: t.name, price: priceText(t) })), knownMonthlyCost: sum.knownMonthly, budget: budgetText(s.profile), overBudget: sum.overBudget, priceNotVerified: sum.unknownPrice, cheaper }
      s.out.budget = result
      return { result, summary: `Known cost $${sum.knownMonthly} a month vs budget ${budgetText(s.profile)}${sum.unknownPrice.length ? `; ${sum.unknownPrice.length} price Not Verified` : ''}` }
    },
  },

  check_compatibility: {
    description: "Check which tools connect to the software the owner already uses (or to the software named), using each vendor's listed integrations. Unlisted means Not Verified, not impossible.",
    parameters: { type: 'object', properties: { toolIds: { type: 'array', items: { type: 'string' } }, software: { type: 'array', items: { type: 'string' } } } },
    label: a => `Checked which tools work with ${list(((Array.isArray(a?.software) && a.software.length) ? a.software : ['your software']).slice(0, 3))}`,
    run(args, s) {
      const software = (Array.isArray(args?.software) && args.software.length ? args.software : s.profile?.software ?? []).map(String).slice(0, 10)
      const ids = Array.isArray(args?.toolIds) && args.toolIds.length ? args.toolIds : s.picks.map(x => x.toolId)
      const tools = ids.map(id => byId.get(id)).filter(Boolean)
      if (!tools.length) return { result: { error: 'No tools to check. Build the stack first or give tool ids.' }, summary: 'No tools to check' }
      const rows = tools.map(t => ({ tool: t.name, connectsTo: software.filter(x => connects(t, x)), notListed: software.filter(x => !connects(t, x)), listedIntegrations: t.integrations }))
      const hits = rows.filter(r => r.connectsTo.length).length
      s.out.compat = rows
      return { result: { software, tools: rows, note: 'A connection that is not listed is Not Verified. It may still work through a tool like Zapier.' }, summary: `${hits} of ${rows.length} tools list a connection to ${list(software) || 'your software'}` }
    },
  },

  compare_tools: {
    description: 'Compare 2 to 4 catalog tools side by side: score for this owner, price, free plan, integrations, setup ease, privacy and cancellation. The app also shows this comparison to the owner.',
    parameters: { type: 'object', properties: { toolIds: { type: 'array', items: { type: 'string' } } }, required: ['toolIds'] },
    label: a => `Compared ${list((a?.toolIds ?? []).map(id => byId.get(id)?.name).filter(Boolean))}`,
    run(args, s) {
      const ids = [...new Set((Array.isArray(args?.toolIds) ? args.toolIds : []).filter(id => byId.has(id)))].slice(0, 4)
      if (ids.length < 2) return { result: { error: 'Give at least 2 catalog tool ids.' }, summary: 'Needed 2 tools' }
      const ranked = s.profile ? ranking(s) : null
      const rows = ids.map(id => {
        const t = byId.get(id), sc = ranked?.find(r => r.tool.id === id)
        return { toolId: id, tool: t.name, scoreForThisOwner: sc?.score ?? null, price: priceText(t), freePlan: t.pricing.startingMonthly === null ? 'Not Verified' : t.pricing.startingMonthly === 0, solves: t.solves.map(problemLabel), integrations: t.integrations, setupEase: `${t.setup}/5 (lower is easier, our estimate)`, privacy: t.privacy.summary ?? 'Not Verified', cancellation: t.cancellation ?? 'Not Verified' }
      })
      s.out.compare = ids
      return { result: { tools: rows }, summary: rows.map(r => `${r.tool}${r.scoreForThisOwner !== null ? ` ${r.scoreForThisOwner}` : ''}`).join(' vs ') }
    },
  },

  get_tool_details: {
    description: "Get one tool's label: price, features, integrations, privacy, cancellation and risks. Missing facts are Not Verified.",
    parameters: { type: 'object', properties: { toolId: { type: 'string' } }, required: ['toolId'] },
    label: a => `Looked up ${byId.get(a?.toolId)?.name ?? 'a tool'}`,
    run(args, s) {
      const t = byId.get(args?.toolId)
      if (!t) return { result: { error: 'Unknown tool id' }, summary: 'Unknown tool' }
      s.out.details = t.id
      return { result: { tool: t.name, vendor: t.vendor, category: t.category, price: priceText(t), solves: t.solves.map(problemLabel), integrations: t.integrations, features: t.features, privacy: t.privacy.summary ?? 'Not Verified', cancellation: t.cancellation ?? 'Not Verified', risks: t.risks }, summary: `${t.name}: ${priceText(t)}` }
    },
  },

  research_vendor: {
    description: "Read a vendor's web page that the OWNER gave you and draft a label. Code keeps a fact only if its quote appears word for word on the page; everything else is Not Verified. Only use a web address the owner wrote.",
    parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
    label: a => { try { return `Read ${new URL(a.url).hostname} and checked every quote` } catch { return 'Read a vendor page' } },
    async run(args, s, ctx) {
      const url = String(args?.url ?? '').trim()
      // Safety: the agent may only fetch addresses the owner typed, never ones it found in a page or invented.
      if (!/^https?:\/\/\S+\.\S+/.test(url) || !s.ownerText.includes(url.replace(/\/$/, ''))) return { result: { error: 'Only research a web address the owner wrote.' }, summary: 'Refused an address the owner did not give' }
      try {
        const r = await research(url, { useAI: ctx.useAI, provider: ctx.provider, timeoutMs: Math.max(3000, ctx.timeLeft()) })
        s.out.research = r.result
        if (r.usage) ctx.addUsage(r.usage)
        const d = r.result.draft
        return { result: { tool: d.name, price: d.pricing.display, integrations: d.integrations, features: d.features, privacy: d.privacy.summary ?? 'Not Verified', cancellation: d.cancellation ?? 'Not Verified', factsVerified: r.result.counts, note: r.note }, summary: `${r.result.counts.verified} of ${r.result.counts.total} facts verified word for word (${r.source === 'ai' ? 'AI read' : 'rule-based read'})` }
      } catch (e) {
        return { result: { error: `Could not read that page: ${e.message}` }, summary: `Could not read the page (${e.message})` }
      }
    },
  },

  create_pilot_plan: {
    description: 'Create the 30-day pilot plan for the stack. Only works after the owner has approved the stack in the app (their approval is in the session). Returns the weekly plan, success measures and cancellation reminders.',
    parameters: { type: 'object', properties: {} },
    label: () => 'Built your 30-day pilot plan',
    run(_a, s) {
      if (!s.profile) return needProfile
      if (!s.approval?.toolIds.length) return { result: { error: 'The owner has not approved a stack yet. Ask them to review and approve it in the app.' }, summary: 'Waited for your approval' }
      const plan = pilotPlan(s.profile, s.approval.toolIds.map(id => byId.get(id)))
      s.out.pilot = true
      return { result: { firstTool: plan.tools[0]?.name, weeks: plan.weeks.map(w => w.title), successMeasures: plan.metrics, knownMonthlyCost: plan.knownMonthly, toolsWithPriceNotVerified: plan.unknownPriceCount }, summary: `4 weeks, starting with ${plan.tools[0]?.name}` }
    },
  },
}

export const TOOL_SPECS = Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, parameters: t.parameters }))
export { stackReport, byId, priceText }
