// Optional Claude features. The API key stays on the server and is never sent to the browser.
// Every function throws when Claude is not configured; callers fall back to deterministic results.
import Anthropic from '@anthropic-ai/sdk'

const KEY = process.env.ANTHROPIC_API_KEY
const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5-5'
const client = KEY ? new Anthropic({ apiKey: KEY, timeout: 60_000, maxRetries: 1 }) : null
export const claudeEnabled = !!client

const RULES = 'Use ONLY the facts provided. Never invent tool prices, integrations, privacy terms or reviews. If a price is null or Not Verified, say so. Label every estimate as an estimate.'

async function ask(system, payload, schema, maxTokens = 4000) {
  if (!client) throw new Error('Claude is not configured')
  const r = await client.beta.messages.create({
    model: MODEL, max_tokens: maxTokens,
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    output_config: { effort: 'medium', ...(schema ? { format: { type: 'json_schema', schema } } : {}) },
    system,
    messages: [{ role: 'user', content: typeof payload === 'string' ? payload : JSON.stringify(payload) }],
  })
  if (r.stop_reason === 'refusal') throw new Error('Claude declined this request')
  const text = r.content.filter(b => b.type === 'text').map(b => b.text).join('')
  return schema ? JSON.parse(text) : text
}

export const explain = input => ask(
  `You explain AI tool recommendations to nontechnical small business owners in plain English, 3 or 4 sentences. ${RULES} End with one concrete first step. Do not use em dashes or emojis.`,
  { business: input.profile, tool: input.tool, score: input.score, breakdown: input.breakdown }, null, 600)
