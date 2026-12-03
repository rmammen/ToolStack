# Reproducing ToolStack

A step-by-step guide for a grader. Allow about 15 minutes. Everything works without an AI key; with a free Gemini key you also see the AI path.

## 1. Prerequisites
- **Node.js 24 or newer** (`node -v` should print v24 or higher). Download from https://nodejs.org.
- **git**.
- Optional: a free **Google Gemini API key** from https://aistudio.google.com/apikey.

## 2. Get the code
```bash
git clone https://github.com/rmammen/stackd.git
```
```bash
cd stackd
```
```bash
git checkout toolstack
```
`main` is the original Stackd site. All ToolStack work is on `toolstack`.

## 3. Install
```bash
npm install
```

## 4. Optional: add the AI key
```bash
cp .env.example .env
```
Open `.env` and put your key after `GEMINI_API_KEY=`. Do not commit this file (it is in `.gitignore`). Without a key, every agent uses its built-in fallback and the trace says "Built-in rules".

## 5. Run
```bash
npm run dev
```
Open http://localhost:5173. The terminal shows `ToolStack API on http://localhost:8787 (Gemini gemini-3.5-flash)` with a key, or `(Gemini off, using built-in results)` without one.

## 6. Demo script (about 5 minutes)
1. **Your Business.** Click **Try an example** (coffee shop, $100 budget), then **Build my profile**. A live status line shows while the Intake Agent works. Check:
   - "Here is what we understood": problems, software (Square, QuickBooks, Instagram), team of 6, $100 budget, tasks with 3 and 4 hours a week.
   - "How ToolStack decided": one step, labeled **Gemini** or **Built-in rules**, with time and tokens.
2. Click **Looks right, show my recommendations**. On **Recommendations**:
   - **Proposed stack**: Goodcall (missed calls), Wave (bookkeeping, swapped in for QuickBooks to stay within budget), Canva (social posts). Known cost $79 a month. The amber note explains the swap.
   - The explanation ends with "First step:" and names tools whose price is Not Verified.
   - The trace now has a second step, the Recommendation Agent, with its tool calls when Gemini ran.
3. **Human checkpoint.** Open **Pilot Plan** first: it says "Approve your stack first". Go back, click **Edit before approving**, swap one tool, then **Approve my edited stack**. The trace gains an "Owner approval" step. **Pilot Plan** now uses exactly the approved tools.
4. **Add a Tool.** Paste `https://www.goodcall.com/pricing` and click **Read page**. Each fact shows its quote and a **Verified** or **Not Verified** badge. Nothing is saved until you click **Confirm and save**.
5. **Compare.** Add several tools, rank your priorities, and read why the best fit wins.

## 7. Tests
```bash
npm test
```
Expected: `pass 22`, `fail 0`. Tests make no network or AI calls (run them without `GEMINI_API_KEY` exported in your shell). They cover the scoring engine and budget rules, each agent's fallback, the word-for-word quote check, approval rules, and the URL guard that blocks private addresses.

## 8. Evaluation
```bash
npm run eval
```
Runs 4 personas (coffee shop, HVAC contractor, landscaper, restaurant from `eval/personas.json`) through Intake and Recommend, and the Research Agent on 3 vendor pricing pages. It prints, per persona, which source produced each step (Gemini or fallback), then a summary:
- problem-id match (expected problems found, and predicted problems that were expected)
- stack tools with a known price within budget, and how many are Not Verified
- stacks whose known total fits the budget
- stack tools compatible with the persona's current software
- label fields verified vs Not Verified, and the verified-quote pass rate
- tokens used and estimated cost ($0 on the free tier; set `EVAL_PRICE_IN_PER_M` and `EVAL_PRICE_OUT_PER_M` for a paid estimate)

Results are written to `eval/results.csv`. The committed CSV and the numbers in the README come from one run; yours will differ when Gemini answers differently, is rate limited, or vendor pages change. Without a key the persona numbers come from the deterministic fallbacks and research shows 0 verified fields.

## 9. Production build (optional)
```bash
npm run build
```
```bash
npm start
```
Open http://localhost:8787.

## Troubleshooting
- **"Gemini free-tier limit reached"** in the trace: the daily or per-minute quota is used up. The app keeps working on fallbacks; try again later.
- **"Too many requests"**: the agent routes allow 20 calls per 10 minutes per address. Wait a few minutes.
- **A vendor page cannot be read**: some sites block automated readers (for example Canva returns 403). Enter the details by hand.
