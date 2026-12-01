# ToolStack agent skills

What each agent can do, what it is allowed to use, and how it fails safely. Implementation details are in `AGENTS.md`.

## Intake Agent
| | |
|---|---|
| Skill | Turn an owner's plain-language description of their business and typical day into a structured business profile |
| Input | Free text, optional monthly budget |
| Output | Business type, problems (mapped to ToolStack problem ids), current software, team size, budget (or "unknown"), tasks with estimated hours per week, assumptions |
| Tools | None (single structured-output call) |
| Guardrails | Never invents a budget; lists every assumption so the owner can correct it |
| Without AI | Keyword matching to problem ids |

## Research Agent
| | |
|---|---|
| Skill | Read a vendor's web page and draft an AI Nutrition Label for that tool |
| Input | Vendor URL |
| Output | Draft label: price, free plan, integrations, features, data and privacy terms, cancellation, each with a source quote and link |
| Tools | `fetch_page` (SSRF-guarded fetch in `server/discover.js`) |
| Guardrails | A fact counts as verified only if its quote appears word for word on the page (checked in code); everything else shows Not Verified. Page text is treated as data, never instructions. The owner confirms the draft before it joins the catalog |
| Without AI | Rule-based extraction, all fields Not Verified |

## Recommendation Agent
| | |
|---|---|
| Skill | Rank tools for a profile, propose a 2 to 4 tool stack within budget, and explain why in plain English |
| Input | Business profile |
| Output | Ranked tools with score breakdowns (out of 100), proposed stack with total monthly cost, short explanation ending in one first step |
| Tools | `rank_tools` (deterministic scoring: fit 35, price 20, integrations 20, setup 15, reliability 10), `build_stack`, `get_label` |
| Guardrails | Scores and prices come only from tools; the model cannot change them. Names every tool whose price is Not Verified |
| Without AI | Template explanation built from the score breakdown |

## Orchestrator (code, not AI)
Runs the agents in order, records a trace of every step (agent, output, tokens, time) shown in the "How ToolStack decided" panel, enforces rate limits, and waits for the owner's approval before generating the pilot plan.

## Human checkpoint
The owner approves or edits the proposed stack. Only then is the 30-day pilot plan created: one success metric, a cancel-by date before billing starts, weekly steps, and "stop if" rules.
