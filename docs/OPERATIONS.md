# Running Marathon IQ

## What admins can see

Totals, articles, products, feature switches, contact messages and error counts. There is no page that opens a runner's health data, plan or coach conversations. Every admin change is written to `admin_audit_log`.

## Refunds

1. The runner writes through the contact page, choosing "billing". The message appears in Admin, Support.
2. Find the customer in Stripe by email address.
3. A customer can cancel a new paid contract within 14 days for a full refund, under Subscription. Billing stops and they get an email by themselves. You get an email too, and the refund appears in Admin, Support with its deadline. Refund the full amount in Stripe before that date: a full refund clears the entry.
4. Refund the payment in Stripe. To end access straight away, also cancel the subscription immediately. A refund alone does not end access.
5. Stripe tells the app. The runner gets a "Your refund is on its way" notification, and their plan changes if the subscription was cancelled.
6. Mark the message as closed.

## Failed payments

Stripe retries the card. The runner is told, and keeps access for 7 days from the first failure. After that they are on Free until a payment succeeds. Nothing they logged is removed.

## Articles

Admin, Articles. Fill in "Reviewed by" and a date only after a qualified person has really reviewed the text. Until then, readers see "Awaiting review by a qualified professional".

## Privacy requests

Runners can export and delete their data themselves in Settings. If someone cannot log in, confirm that they own the email address before you do anything. To delete an account by hand, cancel any subscription in Stripe first, then delete the user under Authentication in Supabase. Everything else is deleted with it, except contact messages, which you delete in `support_requests`.

## Switches

Admin, System can stop the coach, new payments, new device connections or new sign-ups at once, without a deployment.
