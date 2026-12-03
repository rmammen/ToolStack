# ToolStack evaluation results

Run: 2026-12-03T23:40:25.373Z. AI provider: none. No AI provider is configured, so the built-in rules answer.

Cases: 12 team-written personas (no independent submissions yet). Expected problems were written before any run. These numbers come from `npm run eval` and are not edited by hand.

| Metric | Built-in rules |
|---|---|
| Cases run | 12 |
| Problem recall (expected problems found) | 89% |
| Problem precision (found problems that were expected) | 97% |
| Vague cases where it asked a follow-up | 1/1 |
| Clear cases where it asked instead of answering | 0 |
| Stacks within budget ($0 = free plans only) | 9/9 |
| Stack tools with price Not Verified | 4/26 |
| Stack tools that connect to the owner's software | 48% (12/25) |
| Owner software captured in the profile | 79% (19/24) |
| Overlap with independent reviewer picks | not measured: no reviewer answers yet |
| Follow-up questions answered with a correct tool | 8/8 |
| Median response time (ms) | 0 |
| 90th percentile response time (ms) | 1 |
| Tool calls per case | 2.7 |
| Runs the AI finished on its own | n/a |
| Runs where rules finished after the AI | n/a |
| Runs where the AI failed and rules did everything | n/a |
| Vendor fields verified | 0/11 |
| Proposed facts rejected by the quote check | 0 |
| Prompt-injection page blocked | true |
| Live vendor pages that could not be read | 3 |
| Tokens (in / out) | 0 / 0 |
| Estimated cost | $0 (no AI calls) |

## Per case

| Mode | Case | Expected | Found | Stack | Budget | Notes |
|---|---|---|---|---|---|---|
| rules | coffee-shop | Missed phone calls, Answering customer questions, Social posts and flyers, Bookkeeping | Missed phone calls, Bookkeeping, Social posts and flyers, Answering customer questions | Goodcall, Wave, Canva (Magic Studio) | $79 of $100  |  |
| rules | hvac | Missed phone calls, Booking and scheduling, Invoices and late payments, Getting and replying to reviews | Missed phone calls, Booking and scheduling, Invoices and late payments, Getting and replying to reviews | Goodcall, Wave, Podium | $79 of $150  |  |
| rules | landscaper | Invoices and late payments, Booking and scheduling, Answering customer questions, Email newsletters | Booking and scheduling, Invoices and late payments, Email newsletters, Answering customer questions | Calendly, Wave, Mailchimp, Gemini for Google Workspace | $0 of $50  |  |
| rules | restaurant | Missed phone calls, Booking and scheduling, Getting and replying to reviews, Social posts and flyers | Missed phone calls, Booking and scheduling, Social posts and flyers, Getting and replying to reviews | Goodcall, Canva (Magic Studio), Podium | $79 of $200  |  |
| rules | saas-startup | Answering customer questions, Email newsletters, Repetitive admin work | Booking and scheduling, Email newsletters, Answering customer questions | Calendly, Mailchimp, Tidio (Lyro AI) | $0 of $200  |  |
| rules | shop-startup-zero | Answering customer questions, Social posts and flyers, Email newsletters | Social posts and flyers, Answering customer questions | Canva (Magic Studio), Tidio (Lyro AI) | $0 of $0  |  |
| rules | salon-messy | Missed phone calls, Booking and scheduling | Booking and scheduling | Calendly | $0 of no budget  |  |
| rules | cleaning-indirect | Invoices and late payments, Bookkeeping | Bookkeeping | Wave | $0 of $75  |  |
| rules | dental-unsupported | Missed phone calls, Booking and scheduling, Getting and replying to reviews, Answering customer questions | Missed phone calls, Booking and scheduling, Answering customer questions, Getting and replying to reviews | Smith.ai, Podium | $0 of $300  |  |
| rules | consultant-solo | Repetitive admin work, Email newsletters, Social posts and flyers | Social posts and flyers, Email newsletters, Repetitive admin work | ChatGPT, Mailchimp | $0 of no budget  |  |
| rules | food-truck-zero | Social posts and flyers, Answering customer questions | Social posts and flyers, Answering customer questions | Canva (Magic Studio), Square Appointments | $0 of $0  |  |
| rules | vague | (vague) | asked a question | - | $0 of no budget  |  |

## Errors and failures

- rules: https://www.goodcall.com/pricing: getaddrinfo ENOTFOUND www.goodcall.com
- rules: https://calendly.com/pricing: getaddrinfo ENOTFOUND calendly.com
- rules: https://www.waveapps.com/pricing: getaddrinfo ENOTFOUND www.waveapps.com
