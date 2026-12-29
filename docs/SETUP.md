# Setup

Copy `.env.example` to `.env.local` for local work. In production, set the same names in Vercel, under Project Settings, Environment Variables.

| Variable | Needed for | Without it |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Everything | The app does not start |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Everything | The app does not start |
| `SUPABASE_SECRET_KEY` | Everything. Server only | The app does not start |
| `NEXT_PUBLIC_SITE_URL` | Links, emails, payment return pages | Uses the production domain Vercel assigned, or `http://localhost:3000` locally |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Paid plans | Upgrade buttons say payments are not open yet |
| `ANTHROPIC_API_KEY` | AI coach | The coach page says it is switched off |
| `COACH_MODEL` | Choosing a model | Uses `claude-opus-5-6` |
| `GARMIN_CLIENT_ID`, `GARMIN_CLIENT_SECRET` | Garmin. See [INTEGRATIONS.md](INTEGRATIONS.md) | Shown as "not switched on yet" |
| `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET` | WHOOP | Shown as "not switched on yet" |
| `POLAR_CLIENT_ID`, `POLAR_CLIENT_SECRET` | Polar | Shown as "not switched on yet" |
| `INTEGRATION_ENCRYPTION_KEY` | Every device connection. `openssl rand -base64 32` | All device connections stay off |
| `CRON_SECRET` | The daily job. `openssl rand -hex 32` | The job refuses to run |
| `NEXT_PUBLIC_LEGAL_ENTITY`, `NEXT_PUBLIC_LEGAL_ADDRESS`, `NEXT_PUBLIC_CONTACT_EMAIL` | Legal pages, contact page, footer, contract emails | A visible placeholder, and paid plans stay closed |
| `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_COMPANY_REGISTRATION`, `NEXT_PUBLIC_VAT_NUMBER` | The same places, when they apply | Left out |
| `SMTP_URL`, `EMAIL_FROM` | Contract confirmations and cancellation receipts | Paid plans stay closed |

Never put `NEXT_PUBLIC_` in front of a secret: those values are sent to the browser.

## Supabase

1. Create a project at [supabase.com](https://supabase.com). Choose an EU region if your runners are mostly in Europe.
2. Copy the project URL, publishable key and secret key from the project's API settings.
3. Create the tables: `npx supabase login`, `npx supabase link --project-ref YOUR_REF`, then `npx supabase db push`.
4. Under Authentication, URL Configuration, set the Site URL to your domain and add `https://YOUR_DOMAIN/auth/confirm` to the redirect list. Until you do, links in emails open `localhost:3000`.
5. Under Authentication, Emails, paste the files in `supabase/templates` into the matching templates, with the subjects from `supabase/config.jsonc`.
6. Keep "Confirm email" on, set the minimum password length to match `supabase/config.jsonc`, and connect an SMTP provider. Supabase's built-in sender only reaches members of your Supabase organisation. Until a provider is connected, you can turn on `instant_signup` under Feature switches in the admin area: new runners then start without confirming their address, but nobody can reset a forgotten password by email.

## Stripe

1. Create two products. **Premium**: €9.99 a month and €79.99 a year. **Elite**: €19.99 a month.
2. In Marathon IQ, open Admin, Products, and paste each price ID (`price_…`). Prices on the website are for display. Stripe charges what the price ID says, so keep the two the same.
3. Add a webhook endpoint at `https://YOUR_DOMAIN/api/stripe/webhook` with these events: `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`, `charge.refunded`. Copy its signing secret.
4. Turn on the customer portal and allow customers to cancel, switch between your prices and update their card.
5. Under Billing settings, turn on retries and emails for failed payments.

Locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

Access is only ever granted by a signed webhook, after the app has read the subscription back from Stripe. Returning from checkout grants nothing.

## AI coach

1. Create a key in the [Claude Console](https://platform.claude.com) and set a monthly spending limit there.
2. Set `ANTHROPIC_API_KEY`.

Claude Opus 5.6 needs an account with 30-day data retention. If your account uses zero data retention, set `COACH_MODEL=claude-opus-5-5`. If the main model's safety system declines a question, the request falls back to another Claude model, and if that declines too the runner sees a polite message.

Monthly message limits per plan are set in Admin, Products. "coach" in Admin, System switches it off at once.

## The first admin

Sign up normally, then run this in the Supabase SQL editor:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'you@example.com';
```

The admin area is at `/admin`. Everyone else gets a "not found" page there.
