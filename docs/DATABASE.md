# Database, security and retention

Tables are defined in `supabase/migrations`. Distances are stored in kilometres, paces in seconds per kilometre, durations in seconds. Units are converted only for display.

| Area | Tables |
| --- | --- |
| Account | `profiles`, `user_consents`, `user_roles` |
| Runner profile | `runner_metrics`, `runner_background`, `training_availability`, `race_performances`, `running_history` |
| Training | `marathon_goals`, `training_plans`, `workouts`, `workout_results`, `daily_checkins`, `plan_adjustments`, `race_day_plans` |
| Coach | `coach_conversations`, `coach_messages`, `ai_action_log` |
| Business | `plan_products`, `subscriptions`, `stripe_events`, `feature_flags`, `support_requests`, `admin_audit_log` |
| Other | `academy_articles`, `notifications`, `notification_preferences`, `integrations`, `integration_credentials`, `analytics_events`, `app_errors`, `rate_limits` |

`runner_metrics` keeps history. Every value has its source, date and whether it was measured, reported or estimated.

## Who can do what

- Row Level Security is on for every table. Runners can only reach their own rows.
- Runners write what they report about themselves. Plans, sessions, suggestions, coach messages, notifications and subscriptions are written only by the server, after validation.
- The database itself hides plan weeks and articles that are not part of someone's subscription.
- `integration_credentials`, `stripe_events`, `analytics_events`, `ai_action_log`, `app_errors`, `support_requests`, `admin_audit_log` and `rate_limits` cannot be read by runners at all.
- The browser never talks to the database. The secret key stays on the server.

`tests/integration/access.test.ts` checks these rules for each table.

## How long data is kept

| Data | Kept |
| --- | --- |
| Account, profile and training | Until the account is deleted |
| Health information | Until consent is withdrawn or the account is deleted |
| Coach conversations | Until deleted by the runner, or 12 months after the last message |
| Coach audit log, without message text | 12 months |
| Product analytics, without health values | 14 months |
| Notifications | 6 months |
| Contact messages | 24 months after they are closed |
| Error records and Stripe event IDs | 90 days |

The daily job applies these periods through `purge_expired_data()`. The privacy page states the same periods, so change both together. Stripe keeps its own payment records.
