# ToolStack

ToolStack is a multi-agent AI system that helps non-technical small business owners choose, compare and safely pilot AI tools. An owner describes their business in plain words. Agents turn that into a profile, rank tools with a deterministic scoring engine, explain the result, and wait for the owner's approval before producing a 30-day pilot plan. Every step is shown in a "How ToolStack decided" trace.

It is a simplified, agentic rebuild of Stackd for a graduate Agentic AI group project. The `toolstack` branch holds this version; `main` is the original Stackd site.

## The problem
Owners know AI could save them time but cannot tell which tools fit their business, what they really cost, whether they work with the software they already use, or what happens to their data. ToolStack answers those questions and shows its reasoning, so an owner can trust or challenge it.

## Architecture

```mermaid
flowchart LR
  O[Owner's description<br/>+ optional budget] --> I[Intake Agent<br/>Gemini structured output<br/>fallback: keyword rules]
  I -->|profile| R[Recommendation Agent<br/>Gemini function calling]
  R -->|calls| T1[rank_tools]
  R -->|calls| T2[build_stack]
  R -->|calls| T3[get_label]
  T1 & T2 & T3 --> E[(Scoring engine<br/>src/lib/engine.ts<br/>tools.json)]
  R -->|ranked tools, stack,<br/>explanation| H{Human checkpoint<br/>Approve or Edit}
  H -->|approved tools| P[30-day pilot plan]
  U[Vendor URL] --> S[Research Agent<br/>fetch with SSRF guard + Gemini]
  S --> V{Code checks each quote<br/>word for word on the page}
  V -->|verified or Not Verified| D[Draft label] -->|owner confirms| E
  subgraph Orchestrator [Orchestrator: plain code, trace, rate limit, 20 s AI limit per agent]
    I
    R
    S
  end
```

- **Orchestrator** (`server/agents/orchestrator.js`): plain code, not an LLM. Runs agents in order, logs each step (agent, input summary, output, source, tokens, time) to a trace returned to the browser. Nothing is stored on the server.
- **Intake Agent** (`server/agents/intake.js`): free text to a structured profile, tasks with hours, and assumptions. Code never accepts a budget the owner did not give.
- **Recommendation Agent** (`server/agents/recommend.js`): the model can only call three tools that run existing code, so scores, prices and integrations always come from the engine. Code checks the explanation (first step present, every Not Verified price named, length).
- **Research Agent** (`server/agents/research.js`): drafts a tool label from a vendor page. A fact counts as verified only if its quote appears word for word in the fetched page and the value appears in the quote. Everything else shows Not Verified. The owner confirms before saving.
- **Scoring engine** (`src/lib/engine.ts`): fit 35, price 20, integrations 20, setup 15, reliability 10. The proposed stack stays within the owner's budget by swapping to a cheaper tool for the same problem, or leaving one out, and says which.
- **AI provider**: Google Gemini API, free tier, `gemini-3.5-flash` by default, called with plain `fetch` from one helper, `server/ai.js`. Every agent has a deterministic fallback, so the app works with no key, when the free tier is exhausted, or when a call takes more than 20 seconds.

## Setup and run
Requires Node 24 or newer.
```bash
npm install
```
Optional AI: copy `.env.example` to `.env` and set `GEMINI_API_KEY` (a free key from Google AI Studio works). The key stays on the server and is sent to Google in a request header.
```bash
npm run dev
```
Open http://localhost:5173 (the API runs on :8787 and Vite proxies `/api`). Production build and server at http://localhost:8787:
```bash
npm run build && npm start
```
Tests (scoring engine, agent fallbacks, quote verification, URL guard; no API calls):
```bash
npm test
```
Evaluation (4 personas through Intake and Recommend, plus Research on 3 vendor pages):
```bash
npm run eval
```

See [REPRODUCE.md](REPRODUCE.md) for a step-by-step walkthrough and demo script.

## Evaluation
`npm run eval` runs the 4 personas in `eval/personas.json` (coffee shop, HVAC contractor, landscaper, restaurant) through Intake and Recommend, and the Research Agent on 3 vendor pricing pages (Goodcall, Calendly, Wave). Per-row results, including which source produced each step, are in `eval/results.csv`.

**Committed run (December 3, 2026): every step used its fallback.** Gemini returned "high demand" errors (503), one call hit the 20-second limit, and the free-tier quota then ran out. So these numbers measure the deterministic fallbacks, not Gemini:

| Metric | Result |
|---|---|
| Expected problems found by Intake | 100% (16/16) |
| Predicted problems that were expected | 100% (16/16) |
| Stack tools with a known price within budget | 77% (10/13); 3 have price Not Verified |
| Stacks whose known total fits the budget | 4/4 |
| Stack tools that connect to the persona's current software | 46% (6/13) |
| Research label fields verified | 0 of 49 (fallback never verifies) |
| Verified-quote pass rate | n/a (no AI proposals this run) |
| Tokens and cost | 0 tokens, $0 |

How to read this honestly:
- The 100% problem match is likely optimistic. The personas were written by the same team that wrote the keyword rules, so their wording fits those rules. Real owners will phrase things differently.
- Compatibility is weak (46%): many good-fit tools do not list integrations with the persona's software (for example Toast or Google Sheets).
- The Research Agent's quote check was exercised in earlier manual runs (Calendly: 16 to 18 of 19 facts verified; 3 of 14 catalog prices saved), not in this eval run. Rerun `npm run eval` when the Gemini free tier is available to measure the AI path.

## Limitations
- **Verification proves words, not meaning.** A quote can be on the page yet answer a different question (for example, a feature for cancelling appointments read as the subscription cancellation policy). Prompts reduce this; they do not remove it.
- **Most prices are Not Verified.** Only 5 of 16 catalog tools have a known paid price, and only 3 of those (QuickBooks, Goodcall, Smith.ai) were checked word for word by the Research Agent. Vendor pages change often and many block automated readers.
- **Free-tier limits.** Gemini's free tier has per-minute and daily limits and is sometimes slow or overloaded. The fallbacks keep the app working but give plainer explanations and keyword-based intake.
- **Fallback intake order.** Keyword intake lists problems in a fixed order, not by what the owner said matters most, and budget drops start from the end of that list.
- **Small catalog.** 16 tools. Tools an owner adds are drafts and are not used in the agent's proposed stack.
- **Estimates.** `setup` and `maturity` are editorial estimates, not reviews.
- **No accounts.** Answers, approvals and pilot progress live in the browser only.

## Data honesty
Prices, integrations and policies come from vendors' public pages, with a source link. Anything not confirmed is `null` and shows **Not Verified**. Prices checked by the Research Agent also carry the exact quote and the date checked (`priceCheck` in `src/data/tools.json`).

## Structure
```
src/data/tools.json      tool catalog (null = Not Verified)
src/lib/engine.ts        deterministic scoring and stack builder
src/lib/agents.ts        browser calls to the agent routes
src/pages/*              Intake, Results (proposed stack + approval), Compare, Pilot, Add a Tool, Free Help, Terms, Pricing
server/index.js          API + static server, rate limit on /api/agents/*
server/ai.js             the one shared AI helper (Gemini, plain fetch)
server/agents/*          orchestrator, intake, recommend, research
server/discover.js       vendor page fetch with SSRF guard
eval/                    personas, eval script, results.csv
```
