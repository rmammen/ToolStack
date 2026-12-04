# Reproducing ToolStack

A step-by-step guide for a grader. Allow about 15 minutes. Everything works without an AI key. With a key you also see the AI advisor choose its own tools.

## 1. Prerequisites
- **Node.js 24** recommended (22.18 or newer also works). Check with `node -v`. Download from https://nodejs.org.
- **git**.
- Optional: an API key for one AI provider (for example a free Google Gemini key from https://aistudio.google.com/apikey).
- Optional, for the browser test only: Playwright (`npm i -D playwright && npx playwright install chromium`).

## 2. Get the code
```bash
git clone https://github.com/rmammen/ToolStack.git
```
```bash
cd ToolStack
```
`main` has this version and is deployed to the live site, https://toolstack-fxcja2fqdabbaqaz.eastus2-01.azurewebsites.net (no install needed to try it).

## 3. Install
```bash
npm install
```

## 4. Optional: turn on the AI
```bash
cp .env.example .env
```
Open `.env` and set, for example, `AI_PROVIDER=gemini` and `AI_API_KEY=<your key>`. The comments in the file list the other providers. Never commit `.env`; it is in `.gitignore`. Without a key the app runs on built-in rules, and the plan says "Built-in rules".

## 5. Run
```bash
npm run dev
```
Open http://localhost:5173. Check http://localhost:8787/api/health: it shows `"ai": true` with the provider and model, or `"ai": false` with the reason. It never shows a key.

## 6. Demo script (about 5 minutes)
1. **Home.** Read the quote, what ToolStack does and how the score works. Click **Start my plan**.
2. **A vague description.** Type "We are a small family business and want to grow with AI." and click **Build my AI plan**. The advisor asks **one** question with answer buttons instead of guessing. Click **Rewrite my description instead**, then go back to the home page.
3. **The example.** On the home page click **See an example** (Golden Hour Coffee, $100 budget), then **Build my AI plan**. A live panel lists each step as it happens.
4. **Your plan.** Check these:
   - Challenges: missed calls, bookkeeping, social posts, customer questions, with hours per week.
   - Stack: Goodcall, Wave and Canva. Known cost $79 of $100. Each card shows why, the cost, software connections and data terms, or **Not Verified**.
   - **How ToolStack decided**: every tool call, marked "Chosen by the AI" or "Chosen by built-in rules", with times and tokens.
5. **Customize.** Click **Swap** on a tool: alternatives for that challenge, ranked, with cost changes. Ask the advisor **"Is there a cheaper option?"**. The trace shows it chose `check_budget`. Click **Compare options** for a side-by-side table with plain verdicts.
6. **Human checkpoint.** Click **Approve and start my pilot**. Nothing is bought. The pilot page has a 4-week checklist that uses exactly the approved tools, success measures, cancellation reminders and free expert help. Reload the page: progress is kept.
7. **Guardrails (optional).** On **Browse tools**, research a vendor page. Each fact shows its quote and **Verified** or **Not Verified**, and nothing is saved until you confirm. Ask the advisor "Start my 30 day pilot" before approving: it refuses.

## 7. Tests
```bash
npm test
```
Expected: `pass 28`, `fail 0`. No network or AI calls are made. The tests cover the scoring engine and budget rules, and the advisor loop driven by a scripted test provider (tool choices, `ask_owner` stopping, fallback on errors, replacing a reply with an invented price). They also cover approval and pilot rules, quote verification and a prompt-injection page.
```bash
npm run build
```
```bash
npm run e2e
```
Expected: `E2E passed: 13 steps`. `SHOTS=1 npm run e2e` saves screenshots to `e2e/screenshots/`.

## 8. Evaluation
```bash
npm run eval
```
This runs the 12 personas in `eval/personas.json`: coffee shop, HVAC, landscaper, restaurant, a SaaS startup, a $0 online shop, a messy salon note, an indirect cleaning business, a dental office with unsupported software, a solo consultant, a $0 food truck and a vague case. It also runs 8 follow-up questions, 3 live vendor pages and a local prompt-injection page. Rules mode always runs. AI mode runs on the same cases when a provider is configured. Free tiers are rate limited, so the eval waits 4 seconds between AI calls (`EVAL_AI_PAUSE_MS`). Add `-- --rules-only` to skip the AI.

Outputs: `eval/results.csv` (one row per case, mode, follow-up and page), `eval/summary.json` and `eval/summary.md`. Expected rules-mode summary (deterministic, so it should match):

| Metric | Rules mode |
|---|---|
| Problem recall / precision | 89% / 97% |
| Vague case asked a question | 1/1 |
| Stacks within budget ($0 = free only) | 9/9 |
| Stack tools connecting to owner software | 48% (12/25) |
| Follow-up questions routed to a correct tool | 8/8 |
| Injection page blocked | true |

The live vendor pages depend on your network and the vendors' sites; failures are listed, not hidden. AI-mode numbers vary between runs and providers. For a cost estimate, set `EVAL_PRICE_IN_PER_M` and `EVAL_PRICE_OUT_PER_M` (US dollars per million tokens).

To add independent evidence, follow `eval/REVIEWERS.md`: blind submissions go in `eval/submissions/`, expert picks in `eval/expert_answers.json`, then rerun the eval.

## 9. Production build (optional)
```bash
npm run build && npm start
```
Open http://localhost:8787.

## Troubleshooting
- **The plan says "AI + built-in rules" or "Built-in rules" with a key set:** open **How ToolStack decided**; the note says why (for example "429 quota" or "ran out of time"). The plan is still complete.
- **"Too many requests":** the advisor allows 30 runs per 10 minutes per address. Wait a few minutes.
- **A vendor page cannot be read:** some sites block automated readers. Enter the details by hand.
- **`npm run e2e` says Playwright is not installed:** see Prerequisites, or skip it; it is not needed to run the app.
