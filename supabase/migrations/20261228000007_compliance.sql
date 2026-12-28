-- Data minimisation, a record of every consent, and the 14-day right to cancel a paid contract.

-- ───────────── Data the app never used ─────────────
-- Nothing in the plan, the charts or the coach read these, so there is no reason to hold them.
delete from public.runner_metrics where metric_type in ('weight', 'height', 'body_fat');
alter table public.runner_metrics drop constraint runner_metrics_metric_type_check;
alter table public.runner_metrics add constraint runner_metrics_metric_type_check check (metric_type in (
  'resting_hr', 'max_hr', 'hrv', 'vo2max', 'lactate_threshold_hr', 'lactate_threshold_pace', 'typical_pace', 'cadence',
  'weekly_distance', 'longest_run', 'sleep_duration', 'sleep_quality', 'training_fatigue'));
alter table public.profiles drop column height, drop column weight, drop column sex_information, drop column gender_information, drop column country;
-- The plan only needs to know whether there is an injury history, not what it was.
alter table public.runner_background add column has_injury_history boolean;
update public.runner_background set has_injury_history = true where nullif(trim(injury_history), '') is not null;
alter table public.runner_background drop column injury_history, drop column limitation_notes, drop column years_running, drop column recovery_preferences;

-- ───────────── Consent ─────────────
-- user_consents holds the current choice. This keeps every change, so consent can be shown to have been given, and when.
create table public.consent_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  consent_type text not null,
  granted boolean not null,
  consent_version text not null,
  created_at timestamptz not null default now()
);
create index consent_log_user on public.consent_log (user_id, created_at);
create or replace function public.log_consent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.granted is distinct from old.granted or new.consent_version is distinct from old.consent_version then
    insert into public.consent_log (user_id, consent_type, granted, consent_version) values (new.user_id, new.consent_type, new.granted, new.consent_version);
  end if;
  return new;
end $$;
revoke execute on function public.log_consent() from public, anon, authenticated;
insert into public.consent_log (user_id, consent_type, granted, consent_version, created_at)
  select user_id, consent_type, granted, consent_version, updated_at from public.user_consents where consent_type <> 'privacy';
create trigger user_consents_log after insert or update on public.user_consents for each row execute function public.log_consent();

-- A privacy policy is information, not something to agree to, so sign-up no longer records agreement to it.
delete from public.user_consents where consent_type = 'privacy';
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb); v text := coalesce(m->>'consent_version', 'unknown');
begin
  insert into public.profiles (user_id, first_name, preferred_units, timezone) values (
    new.id,
    coalesce(nullif(left(trim(m->>'first_name'), 60), ''), 'Runner'),
    case when m->>'preferred_units' = 'imperial' then 'imperial' else 'metric' end,
    coalesce(left(m->>'timezone', 64), 'UTC'));
  insert into public.user_consents (user_id, consent_type, granted, consent_version) values
    (new.id, 'terms', coalesce((m->>'terms')::boolean, false), v),
    (new.id, 'marketing', coalesce((m->>'marketing')::boolean, false), v);
  insert into public.subscriptions (user_id) values (new.id);
  insert into public.notification_preferences (user_id) values (new.id);
  insert into public.analytics_events (user_id, event) values (new.id, 'account_created');
  return new;
end $$;

-- ───────────── Right to cancel ─────────────
alter table public.subscriptions add column contract_started_at timestamptz;   -- start of the current paid contract
alter table public.subscriptions add column contract_confirmed_at timestamptz; -- when the confirmation email was sent
-- Kept after the account is deleted, because it is evidence of a consumer's legal statement and of the refund owed.
create table public.contract_cancellations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) <= 200),
  contract text not null,
  stripe_customer_id text,
  stripe_subscription_id text not null unique,
  contract_started_at timestamptz not null,
  submitted_at timestamptz not null default now(),
  billing_stopped_at timestamptz,
  acknowledged_at timestamptz,
  refunded_at timestamptz
);
create index contract_cancellations_user on public.contract_cancellations (user_id);

do $$ declare t text; begin
  foreach t in array array['consent_log', 'contract_cancellations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- As before, plus cancelled contracts: six years, the usual limit in Ireland for contract claims and tax records.
create or replace function public.purge_expired_data() returns void
language sql set search_path = '' as $$
  delete from public.analytics_events where created_at < now() - interval '14 months';
  delete from public.app_errors where created_at < now() - interval '90 days';
  delete from public.ai_action_log where created_at < now() - interval '12 months';
  delete from public.coach_conversations where updated_at < now() - interval '12 months';
  delete from public.notifications where created_at < now() - interval '6 months';
  delete from public.support_requests where status = 'closed' and updated_at < now() - interval '24 months';
  delete from public.stripe_events where processed_at < now() - interval '90 days';
  delete from public.rate_limits where window_start < now() - interval '1 day';
  delete from public.contract_cancellations where submitted_at < now() - interval '6 years';
$$;
revoke execute on function public.purge_expired_data() from public, anon, authenticated;
grant execute on function public.purge_expired_data() to service_role;

-- ───────────── Claims nobody has measured ─────────────
update public.academy_articles set content = replace(content, 'The daily check-in takes under a minute. One low score', 'One low score') where slug = 'recovery-after-hard-days';
update public.academy_articles set content = replace(content, 'You will not lose fitness in two weeks of lighter running.', 'Two weeks of lighter running is not enough to undo months of training.') where slug = 'the-taper';
