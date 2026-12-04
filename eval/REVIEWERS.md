# Independent testing guide

The 12 personas in `personas.json` were written by the project team, so on their own they cannot show how ToolStack does with real owners' wording. This guide collects independent evidence in two ways. Each takes about 10 minutes per person. Record only what people actually submit. Never fill in an answer for someone.

## Part A: blind business descriptions (submitters)

Who: small business owners, startup founders, or classmates role-playing a business they know well (a family business or a past job). Mark role-play as role-play.

Send them this, and do not show them ToolStack first:

> Please describe a small business (yours, or one you know well) in 3 to 6 sentences, the way you would tell a friend: what it does, how many people work there, what software or apps it uses, and what eats up the most time each week. If there is a monthly amount you could spend on new tools, say it; if not, leave it out. Please do not include real customer names, passwords or financial account details.
>
> Then answer: which 1 to 4 of these take the most time? Missed phone calls / Booking and scheduling / Invoices and late payments / Bookkeeping / Social posts and flyers / Email newsletters / Answering customer questions / Getting and replying to reviews / Repetitive admin work / None of these

Record each answer as `eval/submissions/<id>.json` by copying `submissions/_template.json`:

- `description`: their words exactly, typos included. Do not tidy them up.
- `budget`: the number they gave, or `null`.
- `software`: the apps they named.
- `expectedProblems`: their own answers to the second question, as ids (`missed_calls`, `scheduling`, `invoicing`, `bookkeeping`, `marketing_content`, `email_marketing`, `customer_messages`, `reviews`, `admin_automation`). This is the owner's own ground truth.
- `submittedBy`: a code such as `P3`, not a name.

## Part B: expert picks (reviewers)

Who: someone who knows small business software (an advisor, an accountant, an IT consultant, an instructor). They must not have seen ToolStack's output for the case.

1. Give them the case description, budget and software (from `personas.json` or a submission).
2. Give them the catalog: the Browse tools page (`#/tools`) or `src/data/tools.json`. Ask them not to use "Get my AI plan".
3. Ask: "Which 2 to 4 of these tools would you recommend to this business first, within its budget?"
4. Record their tool ids in `expert_answers.json` under the case id (for example `{ "reviewer": "R1", "role": "accountant", "answeredAt": "2026-12-05", "picks": ["goodcall", "wave"] }`). For a submission, you can also put them in its `expertPicks`.

## Then run the evaluation

```bash
npm run eval
```

Submissions are picked up automatically and tagged `independent`. The summary reports problem recall and precision against the owners' own answers, and overlap with the reviewers' picks. Overlap is the share of the reviewer's picks (up to the stack size) that ToolStack also chose. With an AI provider configured, every case runs once with built-in rules and once with the AI, so the two can be compared on the same inputs.

## Fairness rules

- Collect descriptions and expert picks **before** looking at ToolStack's answers for them.
- Do not change the keyword rules or prompts to fix a submitted case and then re-score that same case. If you change them, report the scores from before and after.
- Report every submission, including ones ToolStack gets wrong.
- Get each person's permission to use their text in the project, and delete any that contain personal or customer data.
