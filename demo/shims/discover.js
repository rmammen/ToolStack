// Browser stand-in for server/discover.js. A web page cannot read other websites, so vendor research
// needs the full app (npm run dev). The advisor reports this and the owner can still browse every label.
export async function fetchPage() { throw new Error('Reading vendor websites needs the full ToolStack app. This online demo cannot visit other sites.') }
export async function discover() { return fetchPage() }
export const pageText = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
export function extract() { return { name: '', description: '', prices: [], integrations: [], features: [], freeTierMentioned: false, privacyUrl: null, pricingUrl: null } }
