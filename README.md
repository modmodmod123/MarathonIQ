# Marathon IQ

Personalised marathon training: a 20-metric runner profile, a rule-based plan engine, adaptive suggestions the runner approves, an AI coach, analytics, race-day planning and the Marathon Academy.

Built with Next.js (App Router), React, TypeScript, Tailwind CSS, Supabase (Postgres, Auth, Row Level Security), Stripe and the Claude API.

## Run it on your computer

You need Node.js 20.9 or later and Docker.

```bash
npm install
npm run db:start              # local Supabase; prints the API URL and keys
cp .env.example .env.local    # paste the URL, publishable key and secret key
npm run dev                   # http://localhost:3000
```

Sign-up emails arrive in the local inbox at http://127.0.0.1:54324. Payments, the coach and device connections stay off, and say so, until you add their keys.

A demo account with six weeks of sample training: `DEMO_EMAIL=demo@example.com DEMO_PASSWORD=choose-one npm run seed:demo`. It shows a "Demo data" banner on every page.

## Tests

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | Types |
| `npm test` | Plan engine, paces, adaptation, pacing, imports, coach safety, validation |
| `npm run test:integration` | Data isolation, plan limits, saving plans, consent, Stripe webhooks, coach, daily job. Needs `db:start` |
| `npm run build && npm run test:e2e` | The full runner journey, slow and failing connections, and every page at three sizes with accessibility checks. Needs `db:start` |

GitHub runs all of these on every push (`.github/workflows/ci.yml`).

The tests refuse to run against anything but a local Supabase. Stripe and the AI provider are replaced by local stand-ins, so tests cost nothing. Browser tests need `npx playwright install chromium`, or `CHROMIUM_PATH` pointing to a Chromium you already have.

## Documentation

- [Setup: every key, and what it switches on](docs/SETUP.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Integrations: what works, and what is not possible today](docs/INTEGRATIONS.md)
- [How the training engine works](docs/ENGINE.md)
- [Database, security and data retention](docs/DATABASE.md)
- [Running the business: admin, refunds, articles, privacy requests](docs/OPERATIONS.md)

## Where things are

| Folder | Contents |
| --- | --- |
| `app/(site)` | Public pages |
| `app/(auth)`, `app/auth` | Log in, sign up, password reset |
| `app/app` | The signed-in app |
| `app/admin` | Admin area |
| `app/api` | Coach, Stripe webhook, data export, daily job, device connections |
| `actions` | Server actions: every change a person makes |
| `lib/training` | The plan engine. Plain functions with no database access |
| `lib/services` | Loading and saving, with permission checks |
| `lib/coach`, `lib/integrations` | AI coach, Stripe, Garmin, WHOOP, Polar, file import |
| `supabase/migrations` | Database schema and access rules |

## Before you launch

- [ ] A solicitor reviews the privacy policy, terms, cookie policy and order flow (`lib/legal-text.ts`, `components/billing/order.tsx`). See [docs/LEGAL.md](docs/LEGAL.md).
- [ ] A qualified coach reviews the training rules, and suitable professionals review the Academy articles. Each article says it is awaiting review until you record a reviewer in the admin area.
- [ ] `NEXT_PUBLIC_LEGAL_ENTITY`, `NEXT_PUBLIC_LEGAL_ADDRESS`, `NEXT_PUBLIC_CONTACT_EMAIL`, `SMTP_URL` and `EMAIL_FROM` are set. Paid plans stay closed without them.
- [ ] Custom email sending (SMTP) is set up in Supabase.
- [ ] One real test payment, cancellation and refund in Stripe test mode.
