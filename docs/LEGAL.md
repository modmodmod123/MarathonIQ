# Legal and privacy

How the code keeps the promises in the legal pages. This is not legal advice, and a solicitor still has to review the texts.

| Promise | Where it lives | Checked by |
|---|---|---|
| Legal texts | `lib/legal-text.ts`, shown at `/privacy`, `/terms`, `/cookies`, `/accessibility` | Update `LEGAL.updated` in `lib/legal.ts` when a text changes |
| Business identity | `NEXT_PUBLIC_LEGAL_*` and related settings, read in `lib/legal.ts` | `canSell()` keeps paid plans closed until name, address and email are set |
| Only necessary cookies | `lib/supabase/cookies.ts` | `tests/e2e/legal.spec.ts` fails if a public page sets a cookie or contacts another company |
| Separate, recorded consent | `user_consents` (current choice), `consent_log` (every change). Raise `CONSENT_VERSION` when the wording changes | Integration tests |
| Order summary and request to start now | `components/billing/order.tsx`, `actions/billing.ts` | `tests/e2e/journeys.spec.ts` |
| Contract confirmation by email | `confirmContract` in `lib/services/contracts.ts`, called by the Stripe webhook, retried daily | Integration tests |
| "Cancel contract here" for 14 days | `/app/subscription/cancel`, `cancelContract`, table `contract_cancellations` | Integration and browser tests |

Before adding anything that stores data on a device, loads something from another company or collects a new personal detail: update the policy first, and ask for consent if it is not strictly necessary.

## Rules this follows

- Consumer Rights Act 2022, sections [108](https://www.irishstatutebook.ie/2022/en/act/pub/0037/sec0108.html) and [119](https://www.irishstatutebook.ie/2022/en/act/pub/0037/sec0119.html), and section 115A on online cancellation, added by [S.I. 309 of 2026](https://assets.gov.ie/static/documents/26f57082/S.I._309_of_2026_European_Union_Distance_Contracts_for_Financial_Services_Regulations_2026.pdf)
- GDPR, and the Data Protection Commission's [guidance on cookies](https://dataprotection.ie/en/dpc-guidance/cookies)
- EU AI Act, Article 50: people are told that the coach is an AI
- WCAG 2.2 AA as the target for accessibility
