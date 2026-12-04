// Browser stand-in for server/ai.js in the online demo. The demo never calls an AI provider directly
// (a key in a web page would be public); its AI is Claude, through the artifact's "sample" capability (demo/api.js).
export { SHARED_RULES } from './rules.js'
export const ai = { provider: 'none', model: null, enabled: false, reason: 'Claude is not available in this view, so the built-in rules answer.' }
export const AI_TIMEOUT_MS = 120_000
export async function chat() { throw new Error('direct provider calls are not available in the online demo') }
export function readConfig() { return { provider: 'none', enabled: false } }
