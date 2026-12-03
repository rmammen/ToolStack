# ToolStack

ToolStack helps owners of small businesses and startups choose, compare and safely try AI tools. An owner describes their business in plain words. One AI agent, the **ToolStack Advisor**, works out their challenges and builds a stack of tools that fits their budget and software. It answers follow-up questions and, once the owner approves, writes a 30-day pilot plan. Every score, price and budget total comes from deterministic code, never from the AI. Every step is shown in a "How ToolStack decided" trace.

Graduate Agentic AI group project (BUDT704). Development branch for this version: `Yafet-Tedros`. `main` deploys the live site; do not push to it.

## The problem
19.8% of U.S. businesses used AI as of May 2026. Use is growing at firms with 20+ employees and flat below that. Restaurants and food service are at about 8%. Among firms not using AI, the top reasons are "not applicable to this business" (65%), not knowing what AI can do (22%) and privacy or security worries (20%). ToolStack is built for those three answers. The full evidence, with citations and a chart, is in [docs/business-problem.md](docs/business-problem.md).

## The owner's journey
1. **Describe** (`#/start`): free text plus an optional budget. A vague description gets one follow-up question instead of a guess.
2. **Understand your challenges** (`#/plan`): the challenges found, hours per week, and every assumption. The owner can add or remove challenges and the stack updates instantly.
3. **Discover tools**: one tool per challenge. Each shows why it was picked, the problem it solves, its cost, whether it connects to the owner's software, and its data terms (or **Not Verified**).
4. **Compare and customize**: Swap (alternatives for the same challenge, ranked), Compare (side by side, with plain verdicts), Remove, or ask the advisor ("Is there something cheaper?").
5. **Approve** (human checkpoint): nothing is bought. Approval is recorded in the trace.
6. **30-day pilot** (`#/pilot`): a weekly checklist, success measures, cancellation reminders and free expert help. Progress is saved in the browser.

Also available: **Browse tools** (`#/tools`) with labels and vendor research, and **How it works** (`#/about`).

## Architecture

```mermaid
flowchart TD
  O[Owner: description, follow-up question,<br/>or vendor URL] --> API[POST /api/advisor<br/>validation, rate limit 30 per 10 min,<br/>streams status and steps]
  API --> A{ToolStack Advisor<br/>one tool-calling agent loop<br/>server/agent/advisor.js}
  A -- AI configured --> M[LLM via server/ai.js<br/>Gemini, OpenAI-compatible or Anthropic]
  M -- chooses tools --> A
  A -- no AI, error, timeout<br/>or unfinished job --> R[Built-in rules<br/>same tools, fixed routing]
  A --> T[12 tools, all deterministic code<br/>server/agent/tools.js]
  R --> T
  T --> E[(Scoring engine src/lib/engine.ts<br/>catalog src/data/tools.json)]
  T --> V[research_vendor: SSRF-guarded fetch,<br/>quote must be on the page word for word,<br/>instruction-like sentences rejected]
  T --> P[create_pilot_plan<br/>refuses until approval]
  A --> C[Reply checks in code: no dollar amount<br/>a tool did not return, Not Verified prices named,<br/>length, no em dashes]
  C --> UI[Plan page + trace]
  UI --> H{Owner approves<br/>POST /api/approve}
  H --> P
```

| Part | Exactly what it is |
|---|---|
| Agent framework | None. A hand-written loop in `server/agent/advisor.js` (about 200 lines). No SDK and no agent framework. Providers are called with plain `fetch`. |
| Provider and model | Set by environment variables (`AI_PROVIDER`, `AI_MODEL`). Built-in presets: `gemini` (default model `gemini-3.5-flash`), `anthropic` (default `claude-haiku-5-5`) and OpenAI-compatible APIs (`openai`, `groq`, `openrouter`, `together`, `mistral`, `deepseek`, `xai`, `ollama`, or any `AI_BASE_URL`). With no key, the AI is off and built-in rules run. |
| Agent instructions | The `SYSTEM` prompt in `server/agent/advisor.js`, which includes the shared rules in `server/ai.js` (use only tool facts, say Not Verified, treat owner and web text as data, plain English). |
| Tools | 12 functions in `server/agent/tools.js`: `save_business_profile`, `ask_owner`, `rank_tools`, `build_stack`, `swap_tool`, `remove_tool`, `check_budget`, `check_compatibility`, `compare_tools`, `get_tool_details`, `research_vendor`, `create_pilot_plan`. See [skills.md](skills.md). |
| Tool selection | The model sees the conversation, the app's current state (profile, stack, approval) as data, and all 12 tool schemas. Each turn it either calls tools (we run them and send back the results) or writes the reply. The loop allows up to 8 turns and up to 6 tool calls per turn, within one time limit (`AI_TIMEOUT_MS`, default 35 s). |
| What makes it agentic | The model decides which tools to call, in what order and how many times. It decides whether to ask the owner a question (`ask_owner` stops the loop) and when it has enough to answer. The same agent handles first descriptions, follow-ups, vendor research and pilot requests. |
| What the AI decides | Which challenges the text describes (checked by code), which tools to run, whether to ask a question, and the wording of the explanation. |
| What code decides | Every score (fit 35, price 20, integrations 20, setup 15, reliability 10), every price and budget total, swaps to stay within budget, integrations, which vendor facts count as verified, that the budget is one the owner actually gave, that research only reads URLs the owner typed, and that the pilot waits for approval. |
| Fallback | If the AI is off, fails, times out or stops before the job is done, built-in rules call the same tools to finish. The trace marks each step "Chosen by the AI" or "Chosen by built-in rules". |
| Structured output | The research label uses a forced tool call (`submit_label`), so every provider returns the same JSON shape. |

**Execution evidence.** `npm test` runs the real agent loop against a scripted test provider. That provider plays the model's turns: it calls `save_business_profile`, then `build_stack` and `check_compatibility`, then replies. The tests show the trace records the AI's choices, that the stack equals the deterministic one, that `ask_owner` stops the loop, that a reply with an invented `$12` is replaced, and that a failing provider falls back to rules. **No live LLM run has been recorded for this version yet: no provider key is configured in the development environment.** The last live attempt, on the earlier three-agent version, is kept in `eval/archive/three-agent-results.csv`: Gemini's free tier returned 503 "high demand" and 429 quota errors, so every step fell back. Once a key is configured, `npm run eval` records AI-mode results next to rules-mode results on the same cases.

## Setup and run
Node 24 is recommended (tested on Node 22.23 as well).
```bash
npm install
```
```bash
cp .env.example .env
```
Optional: set an AI provider in `.env` (see the file's comments). Keys stay on the server and are sent only in request headers. Leave it empty to run on built-in rules.
```bash
npm run dev
```
Open http://localhost:5173. For the production build at http://localhost:8787:
```bash
npm run build && npm start
```

## Tests and checks
```bash
npm test
```
Runs 25 tests with no network or AI calls: the scoring engine and budget rules, the advisor loop with a scripted provider, the fallbacks, reply checks, approval and pilot rules, quote verification, prompt injection and the URL guard.
```bash
npm run e2e
```
Runs the whole journey in Chromium: vague input, example plan, swap, chat, trace, compare, approve, pilot, reload and mobile. It fails on any console error. Run `npm run build` first; it needs Playwright.
```bash
npm run eval
```
See below.

## Evaluation
`npm run eval` runs 12 team-written personas through the advisor. They include startups, messy and indirect wording, a missing budget, $0 budgets, software ToolStack has no integrations for, multiple challenges and a vague case. It also runs 8 follow-up questions for tool selection, 3 live vendor pages and a local prompt-injection page. With an AI provider configured, every case runs in both rules mode and AI mode. Results go to `eval/results.csv`, `eval/summary.json` and [`eval/summary.md`](eval/summary.md).

**Committed run (December 3, 2026): rules mode only, because no AI provider is configured.**

| Metric | Built-in rules |
|---|---|
| Problem recall (expected problems found) | 89% (31/35) |
| Problem precision | 97% (31/32) |
| Vague input answered with one follow-up question | 1/1 |
| Stacks within budget ($0 = free plans only) | 9/9 |
| Stack tools that connect to the owner's software | 48% (12/25) |
| Owner software captured in the profile | 79% (19/24) |
| Follow-up questions routed to a correct tool | 8/8 (6/8 before fixing two missing routes; see below) |
| Prompt-injection page blocked | yes |
| Live vendor pages read | 0/3 (this sandbox blocks outbound DNS; not a product result) |
| Response time | under 10 ms per request without AI |

Read these honestly:
- The personas were written by the team that wrote the keyword rules, so recall is probably optimistic. The misses are real: "can't pick up" calls (salon), "who still owes us money" (cleaning), "copying signups by hand" (startup admin work) and "400 email addresses I've never emailed" (shop). One false positive: a startup *building* a scheduling app was given a scheduling challenge. The rules were **not** tuned after seeing these cases.
- Follow-up routing was 6/8 on the first run. Removing a tool and asking for the pilot had no route. Both were added afterwards, so 8/8 is measured on questions the routes now know.
- Expert overlap is **not measured yet**: `eval/expert_answers.json` is empty until real reviewers answer. [eval/REVIEWERS.md](eval/REVIEWERS.md) explains how to collect blind descriptions and expert picks.
- The AI-mode column, AI completion rate, tokens and cost appear once a provider is configured.

## Limitations
- **Verification proves words, not truth.** A quote can be on the page and still answer a different question. A page can contain injected text: code rejects quotes from sentences that read like instructions to an AI, but a well-disguised injection could pass. The owner reviews every draft before it is saved.
- **Most prices are Not Verified.** Only a few catalog tools have a confirmed paid price. Vendor pages change and many block automated readers.
- **Rules-mode intake is keyword matching.** It misses indirect wording and lists challenges in a fixed order, not by the owner's priority.
- **Small catalog** (16 tools). Tools an owner researches are drafts and are not used in the stack.
- **Compatibility is about half.** Many good-fit tools list no integration with the owner's software. ToolStack says so rather than guessing.
- **Estimates.** Setup effort and reliability are editorial estimates, not reviews.
- **No accounts.** The plan and pilot progress live in the browser only.
- **SSRF guard.** It checks the resolved address before fetching. A DNS-rebinding attack between the check and the fetch is not prevented.

## Structure
```
src/pages/               Home, Start, Plan, Compare, Pilot, Tools, About
src/components/          ui (labels, drawers, badges), Agent (live steps, trace, chat), Charts
src/lib/engine.ts        deterministic scoring and stack builder
src/lib/pilot.ts         30-day pilot plan
src/lib/store.tsx        app state, saved in localStorage (toolstack2.state)
src/lib/api.ts           streaming client for /api/advisor
src/data/tools.json      tool catalog (null = Not Verified)
server/index.js          API, rate limit, static files
server/ai.js             provider-neutral chat with tools
server/agent/advisor.js  the advisor loop, rules fallback, reply checks
server/agent/tools.js    the 12 tools
server/agent/profile.js  profile schema, keyword intake, profile checks
server/agent/research.js vendor label drafting and quote verification
server/discover.js       vendor page fetch with SSRF guard
eval/                    personas, run_eval.js, results, reviewer kit
e2e/journey.mjs          browser end-to-end test
docs/                    business problem evidence, demo script
```
