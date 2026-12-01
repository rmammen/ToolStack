// Intake Agent: turns an owner's plain-language description into a structured business profile.
// Uses one structured-output Gemini call. Without an API key (or if the call fails), falls back to keyword matching.
import { BUSINESS_TYPES, PROBLEMS, SOFTWARE, typeKey } from '../../src/lib/engine.ts'
import { SHARED_RULES, aiEnabled, generate } from '../ai.js'

const PROBLEM_IDS = PROBLEMS.map(p => p.id)
const TYPE_IDS = BUSINESS_TYPES.map(b => b.id)
const nullable = type => ({ anyOf: [{ type }, { type: 'null' }] })
const obj = properties => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })

const SCHEMA = obj({
  businessName: { type: 'string' },
  businessType: { type: 'string' },
  problems: { type: 'array', items: { type: 'string' } },
  software: { type: 'array', items: { type: 'string' } },
  employees: nullable('integer'),
  budgetStatedInText: nullable('number'),
  tasks: { type: 'array', items: obj({ task: { type: 'string' }, hoursPerWeek: nullable('number'), hoursAreEstimate: { type: 'boolean' }, problemId: nullable('string') }) },
  assumptions: { type: 'array', items: { type: 'string' } },
})

const SYSTEM = `You are the Intake Agent for ToolStack. Read a small business owner's description of their business and typical day, and fill in a business profile.
- businessName: the name if the owner gives one, otherwise "".
- businessType: one of these ids if it fits: ${BUSINESS_TYPES.map(b => `${b.id} (${b.label})`).join(', ')}. Otherwise use the owner's own words, for example "landscaping".
- problems: the owner's time-wasting problems, biggest first. Use these ids where they fit: ${PROBLEMS.map(p => `${p.id} (${p.label})`).join(', ')}. Use the owner's own short words only for problems that do not fit any id.
- software: software and apps the owner says they already use, as they named them.
- employees: the number of people if stated, otherwise null.
- budgetStatedInText: a monthly budget for AI tools only if the owner wrote one in the description, otherwise null. Never guess a budget. A separate budget field is handled by ToolStack's code, so do not mention budgets in assumptions.
- tasks: recurring tasks from their week. hoursPerWeek is the owner's number if they gave one (hoursAreEstimate false). If you estimate it, set hoursAreEstimate true. Use null if you cannot tell. problemId is one of the ids above or null.
- assumptions: every assumption or guess you made, in plain words, so the owner can correct it. Include every estimated hour count.
${SHARED_RULES}`

// Keyword rules for the fallback. Ordered by the ids in PROBLEMS.
const KEYWORDS = {
  missed_calls: /\bmiss(ed|es|ing)?\b[^.]{0,30}\bcalls?\b|phones? (rings?|keeps? ringing)|voicemail|can'?t (pick up|answer) the phone|calls? (go|goes|went) unanswered/i,
  scheduling: /\bbook(ing|ings)?\b|appointment|schedul|reservation|calendar|no-?shows?/i,
  invoicing: /invoice|billing|late pay|get(ting)? paid|chas(e|ing) (customers|payments)/i,
  bookkeeping: /bookkeep|accounting|receipts|expenses|\btax(es)?\b|ledger|payroll/i,
  marketing_content: /social media|instagram post|facebook post|\bposts?\b|flyers?|marketing|tiktok/i,
  email_marketing: /newsletter|email list|email marketing|email campaign/i,
  customer_messages: /questions|\bmessag|\bdms?\b|\btexts?\b|inquir|customer service|reply|respond/i,
  reviews: /\breviews?\b|yelp|rating/i,
  admin_automation: /admin|paperwork|data entry|spreadsheet|repetitive|copy(ing)? and past/i,
}
const EXTRA_SOFTWARE = ['Toast', 'Clover', 'Excel', 'Gmail', 'Outlook', 'Venmo', 'PayPal', 'Stripe', 'Jobber', 'Housecall Pro', 'ServiceTitan', 'Vagaro', 'Yelp', 'TikTok', 'ChatGPT']
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function fallbackIntake(text) {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/)
  const problems = PROBLEM_IDS.filter(id => KEYWORDS[id].test(text))
  const software = [...SOFTWARE, ...EXTRA_SOFTWARE].filter(s => new RegExp(`\\b${esc(s)}\\b`, 'i').test(text))
  const people = text.match(/(\d{1,3})\s+(?:full[- ]time\s+|part[- ]time\s+)?(?:employees|staff|people|workers|team members|technicians|crew)/i)
  const solo = /\b(just me|by myself|on my own|solo)\b/i.test(text)
  const name = text.match(/\b(?:called|named)\s+([A-Z][\w'&]*(?:\s+[A-Z][\w'&]*){0,3})/)
  // Hours are taken only when the owner wrote them in the same clause as the matching problem,
  // so "4 hours on posts and 3 hours on bookkeeping" gives each task its own number.
  const HOURS = /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)/i
  const tasks = problems.map(id => {
    const clauses = sentences.flatMap(s => s.split(/,\s*|;\s*|\s+and\s+/).map(c => ({ c, s })))
    const hits = clauses.filter(x => KEYWORDS[id].test(x.c))
    const pick = hits.find(x => HOURS.test(x.c)) ?? hits[0]
    const h = pick?.c.match(HOURS)
    // Show the clause when it is a full thought (it holds the hours), otherwise the whole sentence.
    const words = pick ? (h ? pick.c : pick.s).trim().replace(/[.!?]+$/, '') : PROBLEMS.find(p => p.id === id).label
    return { task: (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 140), hoursPerWeek: h ? +h[1] : null, hoursAreEstimate: false, problemId: id }
  })
  const assumptions = ['Built with keyword matching because the AI agent was not available. Check that the problems below are right.']
  if (!problems.length) assumptions.push('No known problems were recognized. Try describing what takes up your time in more detail.')
  if (!typeKey(text)) assumptions.push('Business type was not recognized from the description.')
  return { businessName: name ? name[1] : '', businessType: typeKey(text), problems, software, employees: people ? +people[1] : solo ? 1 : null, budgetStatedInText: null, tasks, assumptions }
}

// Code-side checks on whatever the model or the fallback returned. The model cannot invent a budget or a problem id.
function clean(raw, text, budget) {
  const ids = new Set(PROBLEM_IDS)
  const str = (s, n) => String(s ?? '').trim().slice(0, n)
  const problems = [...new Set((raw.problems ?? []).map(p => str(p, 60)).filter(Boolean))].slice(0, 8)
  const software = [...new Set((raw.software ?? []).map(s => str(s, 40)).filter(Boolean))].slice(0, 12)
  const assumptions = (raw.assumptions ?? []).map(a => str(a, 240)).filter(Boolean).slice(0, 10)
  // A budget counts only if the owner typed it in the budget field, or the exact number appears in their text.
  let finalBudget = budget, budgetKnown = budget !== null
  const stated = raw.budgetStatedInText
  if (!budgetKnown && typeof stated === 'number' && stated >= 0 && new RegExp(`\\b${esc(String(stated))}\\b`).test(text.replace(/,/g, ''))) {
    finalBudget = stated; budgetKnown = true
    assumptions.push(`Used the $${stated} per month budget from your description.`)
  }
  if (!budgetKnown) assumptions.push('No budget was given, so the budget is unknown. ToolStack will not guess one.')
  const employees = Number.isInteger(raw.employees) && raw.employees > 0 && raw.employees <= 500 ? raw.employees : null
  const type = str(raw.businessType, 60)
  return {
    profile: {
      businessName: str(raw.businessName, 80) || 'your business',
      businessType: TYPE_IDS.includes(type) ? type : type.toLowerCase(),
      problems, software,
      budget: finalBudget ?? 0, budgetKnown,
      employees: employees ?? 1,
    },
    employeesStated: employees !== null,
    tasks: (raw.tasks ?? []).slice(0, 10).map(t => ({
      task: str(t.task, 140),
      hoursPerWeek: typeof t.hoursPerWeek === 'number' && t.hoursPerWeek >= 0 && t.hoursPerWeek <= 168 ? t.hoursPerWeek : null,
      hoursAreEstimate: !!t.hoursAreEstimate,
      problemId: ids.has(t.problemId) ? t.problemId : null,
    })).filter(t => t.task),
    assumptions,
  }
}

// Returns { result, source, usage, note } for the orchestrator's trace.
export async function intake({ text, budget = null }) {
  if (aiEnabled) {
    try {
      const { data, usage } = await generate({ system: SYSTEM, contents: { description: text }, schema: SCHEMA, maxTokens: 800 })
      return { result: { ...clean(data, text, budget), source: 'ai' }, source: 'ai', usage }
    } catch (e) {
      return { result: { ...clean(fallbackIntake(text), text, budget), source: 'fallback' }, source: 'fallback', ...(e.usage ? { usage: e.usage } : {}), note: `The AI call failed (${e.message}), so keyword matching was used.` }
    }
  }
  return { result: { ...clean(fallbackIntake(text), text, budget), source: 'fallback' }, source: 'fallback', note: 'No API key on the server, so keyword matching was used.' }
}
