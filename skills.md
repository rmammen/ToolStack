# ToolStack Advisor: skills and tools

ToolStack has **one agent**, the ToolStack Advisor (`server/agent/advisor.js`). The agent itself is a language model that chooses tools. Each tool is deterministic code in `server/agent/tools.js`. The model decides which tools to call, in what order, and when to stop or ask the owner a question. The tools compute every fact the owner sees. Implementation rules are in `AGENTS.md`.

> Correction to the earlier version of this file: it listed a `fetch_page` tool for the Research Agent. No tool by that name ever existed. The page fetch is a plain function, `fetchPage()` in `server/discover.js`, called by code with an SSRF guard, never by the model. Today the model's only way to read a web page is the `research_vendor` tool below, which calls `fetchPage()` for an address the owner typed.

## Capabilities and the tools behind them

| Capability | Tools the advisor uses | Guardrails (in code) |
|---|---|---|
| Understand the business and find its challenges | `save_business_profile`, `ask_owner` | Problems must be ToolStack problem ids. A budget is kept only if the owner entered it or wrote that exact number. Every assumption is listed. With no problem found, the tool returns an error that steers the model to `ask_owner`. |
| Rank tools | `rank_tools` | Fixed scoring: fit 35, price 20, integrations 20, setup 15, reliability 10. The model cannot change a score. |
| Build a stack within budget | `build_stack`, `swap_tool`, `remove_tool` | One tool per challenge. To stay within budget it swaps in a cheaper tool for the same challenge, or leaves one out, and says which. A swap is refused if the tool does not solve that challenge. |
| Budget | `check_budget` | Totals come only from known prices. Unknown prices are listed as Not Verified, never guessed. Cheaper options compare paid prices, not free-plan teasers. |
| Compatibility | `check_compatibility` | Uses each vendor's listed integrations. No listed connection means Not Verified, not "impossible". |
| Comparison | `compare_tools`, `get_tool_details` | 2 to 4 catalog tools only. Missing facts are Not Verified. |
| Vendor research | `research_vendor` | Only reads a URL the owner wrote in the conversation. The SSRF guard blocks private addresses. The model must give a quote for each fact. A fact is verified only if the quote is on the page word for word, the value appears in the quote, and the sentence around it does not read like an instruction to an AI. The result is a draft the owner must confirm. |
| Pilot planning | `create_pilot_plan` | Refuses until the owner has approved a stack in the app (`POST /api/approve`). Approval is the owner's action, never the AI's. |

## Tool reference

| Tool | Input | Returns |
|---|---|---|
| `save_business_profile` | businessName, businessType, problems[], software[], employees, budgetStatedInText, tasks[{task, hoursPerWeek, problemId}], assumptions[] | the checked profile, problem labels, tasks, what is still missing |
| `ask_owner` | question, options[] (2 to 5) | stops the loop and shows the question to the owner |
| `rank_tools` | problem (optional) | top tools with score and reasons for each part |
| `build_stack` | none | picks, known monthly cost, budget, Not Verified prices, swaps, tools left out, challenges not covered |
| `swap_tool` | problem, toolId | the new stack and cost |
| `remove_tool` | toolId | the new stack and cost |
| `check_budget` | toolIds (optional) | known total against budget, cheaper options per paid tool |
| `check_compatibility` | toolIds, software (both optional) | for each tool, which of the owner's apps it lists |
| `compare_tools` | toolIds (2 to 4) | side-by-side facts and scores; the app opens a comparison |
| `get_tool_details` | toolId | one tool's full label |
| `research_vendor` | url | a draft label with each fact's quote and Verified or Not Verified |
| `create_pilot_plan` | none | the 4-week plan, success measures and cancellation reminders |

## How the advisor chooses

- **A first description:** usually `save_business_profile`, then `build_stack`, then `check_compatibility` if software was named, then a reply. If nothing usable is found, it calls `ask_owner` instead.
- **A follow-up question:** the tool that answers it. Examples: "cheaper?" leads to `check_budget`, "compare X and Y" to `compare_tools`, "swap X for Y" to `swap_tool`, and a pasted link to `research_vendor`.
- **After approval:** `create_pilot_plan`.

The reply is checked by code before the owner sees it. A dollar amount that no tool returned replaces the reply with a rules-written one. Tools with a Not Verified price must be named (code adds them if missing). Em dashes and emojis are removed, and the length is capped.

## Without AI (built-in rules)

The same tools run, chosen by fixed rules: keyword intake (`fallbackIntake` in `server/agent/profile.js`) and a keyword router for follow-ups (`runRules` in `advisor.js`). Rules also take over when the AI fails, times out, uses too many steps, or stops before the job is done. The trace and the source badge ("AI advisor", "AI + built-in rules", "Built-in rules") show which happened.
