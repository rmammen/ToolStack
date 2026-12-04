// Business profile: what the advisor's save_business_profile tool accepts, the keyword rules used when no AI is
// available, and the code checks applied to every profile (the model cannot invent a budget or a problem id).
import { BUSINESS_TYPES, PROBLEMS, SOFTWARE, typeKey } from '../../src/lib/engine.ts'

const PROBLEM_IDS = PROBLEMS.map(p => p.id)
const TYPE_IDS = BUSINESS_TYPES.map(b => b.id)

// Parameters of the save_business_profile tool. Kept flat and simple so every provider accepts it.
export const PROFILE_PARAMS = {
  type: 'object',
  properties: {
    businessName: { type: 'string', description: 'Business name if the owner gave one, otherwise empty.' },
    businessType: { type: 'string', description: `One of ${TYPE_IDS.join(', ')} if it fits, otherwise the owner's own words (for example "landscaping" or "software startup").` },
    problems: { type: 'array', items: { type: 'string' }, description: `The owner's time-wasting problems, biggest first. Use these ids where they fit: ${PROBLEMS.map(p => `${p.id} (${p.label})`).join(', ')}. Use the owner's own short words only for problems that fit no id. Read between the lines: "nobody grabs the phone" is missed_calls.` },
    software: { type: 'array', items: { type: 'string' }, description: 'Software and apps the owner already uses, as they named them.' },
    employees: { type: 'integer', description: 'Number of people, only if stated. Omit otherwise.' },
    budgetStatedInText: { type: 'number', description: 'Monthly budget for new tools, only if the owner wrote a number. Omit otherwise. Never guess.' },
    tasks: {
      type: 'array', description: 'Recurring tasks from their week.',
      items: { type: 'object', properties: {
        task: { type: 'string' },
        hoursPerWeek: { type: 'number', description: "Owner's number, or your estimate. Omit if unknown." },
        hoursAreEstimate: { type: 'boolean', description: 'true if you estimated the hours' },
        problemId: { type: 'string', description: 'A problem id above, or omit' },
      }, required: ['task'] },
    },
    assumptions: { type: 'array', items: { type: 'string' }, description: 'Every guess you made, in plain words, so the owner can correct it.' },
  },
  required: ['businessType', 'problems', 'software', 'assumptions'],
}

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
export function cleanProfile(raw, text, budget) {
  const ids = new Set(PROBLEM_IDS)
  const str = (s, n) => String(s ?? '').trim().slice(0, n)
  const problems = [...new Set((Array.isArray(raw.problems) ? raw.problems : []).map(p => str(p, 60)).filter(Boolean))].slice(0, 8)
  const software = [...new Set((Array.isArray(raw.software) ? raw.software : []).map(s => str(s, 40)).filter(Boolean))].slice(0, 12)
  const assumptions = (Array.isArray(raw.assumptions) ? raw.assumptions : []).map(a => str(a, 240)).filter(Boolean).slice(0, 10)
  // A budget counts only if the owner typed it in the budget field, or the exact number appears in their text.
  let finalBudget = budget, budgetKnown = budget !== null
  const stated = raw.budgetStatedInText ?? null
  if (!budgetKnown && typeof stated === 'number' && Number.isFinite(stated) && stated >= 0 && new RegExp(`\\b${esc(String(stated))}\\b`).test(text.replace(/,/g, ''))) {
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
    tasks: (Array.isArray(raw.tasks) ? raw.tasks : []).slice(0, 10).map(t => ({
      task: str(t.task, 140),
      hoursPerWeek: typeof t.hoursPerWeek === 'number' && t.hoursPerWeek >= 0 && t.hoursPerWeek <= 168 ? t.hoursPerWeek : null,
      hoursAreEstimate: !!t.hoursAreEstimate,
      problemId: ids.has(t.problemId) ? t.problemId : null,
    })).filter(t => t.task),
    assumptions,
  }
}

