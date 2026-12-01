# ToolStack

ToolStack helps small business owners find, compare and safely pilot AI tools based on their needs, current software and budget.

## Features
| Page | What it does |
|---|---|
| Assessment | 7 short steps with a progress bar: basics (industry, team size up to 500, years, locations), current tools and spend ranges, frustrations, goals and must-haves, budget range and expected use, and tools to keep. Every question has Other, a "why we ask" note, and most have Prefer not to say |
| Recommendations | Ranked tools with a deterministic score out of 100 (fit 35, price 20, integrations 20, setup 15, reliability 10), a plain explanation of the score, why each tool ranks above the next one, must-have checks, a usage-based spend recommendation when the owner is unsure, and savings advice for AI tools they already pay for |
| Nutrition Labels | Pricing, features, integrations, privacy, cancellation, risks and sources. Missing facts show **Not Verified** |
| Compare | Unlimited tools side by side. Owners rank what matters (cost, ease of use, integrations, support, or their own criterion) and the page explains which tool fits best and why, plus each tool's strengths and watch-outs |
| Pilot Plan | Explains what a pilot is, what to do each week and in the tab, marks finished items with a checkmark and color, and shows next steps when everything is done |
| Terms, Pricing | Terms of Service, and a Pricing page (everything is free) |
| Add a Tool | Paste a vendor URL to get a draft label (prices, integrations, policy links), or fill it in by hand |
| Free Help | Links to official free assistance (SBA, SCORE, SBDC, Maryland SBDC, and more) |

The app starts empty, with no sample businesses or data. Every selection list includes an **Other** option for your own entries. There are no accounts. No API key is needed; every AI agent falls back to built-in rules.

## Run locally
Requires Node 24 or newer.
```bash
npm install
```
```bash
npm run dev
```
Open http://localhost:5173. The API runs on :8787 and Vite proxies `/api` to it.

Production build and server, at http://localhost:8787:
```bash
npm run build && npm start
```
Tests (scoring, priorities and URL extraction):
```bash
npm test
```

### Optional AI (Google Gemini, free tier)
Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (a free key from Google AI Studio works). The key is read only on the server, sent to Google in a request header, and never reaches the browser. It powers the Intake and Recommendation agents and plain-English score summaries, using `gemini-3.5-flash` by default (override with `GEMINI_MODEL`). All AI calls go through one helper, `server/ai.js`. Without a key, or when the free-tier limit is reached, each agent uses a deterministic fallback.

### Where data is stored
- Assessment answers, comparisons and pilot progress: the browser (localStorage). Nothing is stored on the server.

## Deploy
- **Any Node host** (Render, Railway, Fly.io): build command `npm install && npm run build`, start command `npm start`. Set `GEMINI_API_KEY` as a secret env var if you want the AI agents.
- **Static only** (Netlify, Vercel, GitHub Pages): deploy `dist/`. URL discovery and the AI agents need the Node server; everything else works.

## Structure
```
src/data/tools.json   researched tool dataset (null = Not Verified)
src/lib/engine.ts     deterministic scoring + stack builder
src/lib/questions.ts  questionnaire options and answer-to-profile mapping
src/lib/priorities.ts priority-weighted comparison
src/pages/*           Home, Assessment, Results, Compare, Pilot, Discover (Add a Tool), Resources (Free Help), Info (Terms, Pricing)
server/index.js       API + static server
server/ai.js          the one shared AI helper (Google Gemini API, plain fetch)
server/agents/*       orchestrator, Intake Agent, Recommendation Agent
server/discover.js    vendor page extraction (SSRF-guarded)
```

## Data honesty
- Prices, integrations and policies come from vendors' public pages. Anything not confirmed is `null` and shows **Not Verified**. **Re-check every entry against its source link before a live demo**, because vendor pricing changes often.
- `setup` and `maturity` are editorial estimates, not reviews. ToolStack does not publish reviews.
- Recommended spend only adds up prices listed in the data and names every tool whose paid price is Not Verified.

## 16-week roadmap
| Weeks | Milestone |
|---|---|
| 1-2 | Human verification pass on every tool field, with a `lastVerified` date per field; expand to 40 tools |
| 3-4 | Move data to SQLite plus an admin review queue for Discover drafts |
| 5-6 | Usability tests with 10 local owners through the Maryland SBDC; fix the top issues |
| 7-8 | Agent pipeline: intake, recommendation and research agents with a visible trace |
| 9-10 | AI-assisted discovery: structured extraction from pricing and terms pages, with citations |
| 11-12 | Shareable pilot plans (PDF export, link), plus email reminders before billing dates |
| 13-14 | Accessibility audit (WCAG 2.2 AA) and Spanish translation |
| 15-16 | Pilot outcome tracking (opt-in), anonymous benchmark data, and partnerships with SBDC advisors |
