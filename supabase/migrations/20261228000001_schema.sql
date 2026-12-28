-- Marathon IQ core schema. Canonical units everywhere: km, seconds, seconds/km, cm, kg, bpm, ms.
create extension if not exists pgcrypto with schema extensions;

create type public.measurement_type as enum ('measured', 'estimated', 'self_reported');
create type public.data_source as enum ('manual', 'file_import', 'garmin', 'apple_health', 'strava', 'whoop', 'derived');
create type public.workout_status as enum ('planned', 'completed', 'partial', 'skipped');
create type public.plan_tier as enum ('free', 'premium', 'elite');

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ───────────── Identity ─────────────
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 60),
  date_of_birth date check (date_of_birth > '1900-01-01'),
  sex_information text check (sex_information in ('female', 'male', 'intersex')),
  gender_information text check (char_length(gender_information) <= 60),
  height numeric(5,1) check (height between 100 and 250),
  weight numeric(5,1) check (weight between 30 and 250),
  preferred_units text not null default 'metric' check (preferred_units in ('metric', 'imperial')),
  country text check (country ~ '^[A-Z]{2}$'),
  timezone text not null default 'UTC' check (char_length(timezone) <= 64),
  onboarding_step smallint not null default 2 check (onboarding_step between 2 and 10),
  onboarding_completed boolean not null default false,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kept outside profiles so that no user-writable row can ever grant a role.
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
$$;

create table public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  consent_type text not null check (consent_type in ('terms', 'privacy', 'marketing', 'health_data', 'ai_coach')),
  granted boolean not null,
  consent_version text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, consent_type)
);

-- ───────────── Runner profile (20-metric system) ─────────────
-- Append-only history: the newest row per metric_type is the current value.
create table public.runner_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  metric_type text not null check (metric_type in (
    'weight', 'height', 'body_fat', 'resting_hr', 'max_hr', 'hrv', 'vo2max',
    'lactate_threshold_hr', 'lactate_threshold_pace', 'typical_pace', 'cadence', 'weekly_distance',
    'longest_run', 'sleep_duration', 'sleep_quality', 'training_fatigue')),
  numeric_value numeric,
  text_value text check (char_length(text_value) <= 500),
  unit text not null,
  source public.data_source not null default 'manual',
  measurement_type public.measurement_type not null default 'self_reported',
  recorded_at date not null default current_date,
  confidence text check (confidence in ('low', 'medium', 'high')),
  cleared boolean not null default false,
  external_id text,
  created_at timestamptz not null default now(),
  check (cleared or numeric_value is not null or text_value is not null)
);
create index runner_metrics_latest on public.runner_metrics (user_id, metric_type, recorded_at desc, created_at desc);
create unique index runner_metrics_external on public.runner_metrics (user_id, source, metric_type, external_id);

create table public.runner_background (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  experience_level text check (experience_level in ('beginner', 'novice', 'intermediate', 'advanced')),
  years_running numeric(4,1) check (years_running between 0 and 80),
  marathons_completed smallint check (marathons_completed between 0 and 1000),
  runs_per_week smallint check (runs_per_week between 0 and 14),
  injury_history text check (char_length(injury_history) <= 1000),
  current_limitation text check (current_limitation in ('none', 'managing', 'limiting')),
  limitation_notes text check (char_length(limitation_notes) <= 1000),
  recovery_preferences text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.training_availability (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  available_days smallint[] not null check (cardinality(available_days) between 3 and 7 and available_days <@ '{0,1,2,3,4,5,6}'::smallint[]), -- 0 = Monday
  long_run_day smallint not null check (long_run_day between 0 and 6),
  session_minutes smallint not null check (session_minutes between 20 and 240),
  long_run_minutes smallint not null check (long_run_minutes between 45 and 360),
  schedule_constraints text check (char_length(schedule_constraints) <= 500),
  strength_access text not null default 'none' check (strength_access in ('none', 'home', 'gym')),
  environment text not null default 'outdoor' check (environment in ('outdoor', 'treadmill', 'both')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (long_run_day = any (available_days))
);

create table public.race_performances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  distance_type text not null check (distance_type in ('5k', '10k', 'half', 'marathon')),
  finish_seconds integer not null check (finish_seconds between 600 and 43200),
  race_date date not null,
  race_name text check (char_length(race_name) <= 120),
  source public.data_source not null default 'manual',
  created_at timestamptz not null default now(),
  unique (user_id, distance_type, race_date)
);

create table public.running_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  activity_type text not null default 'run' check (activity_type in ('run', 'race', 'cross_training')),
  distance numeric(6,2) check (distance > 0 and distance <= 250),
  duration_seconds integer check (duration_seconds between 60 and 172800),
  average_pace integer generated always as (case when distance > 0 then round(duration_seconds / distance)::int end) stored,
  average_heart_rate smallint check (average_heart_rate between 40 and 230),
  source public.data_source not null default 'manual',
  external_id text,
  activity_date date not null,
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (user_id, source, external_id)
);
create index running_history_user_date on public.running_history (user_id, activity_date desc);

-- ───────────── Goals, plans, workouts ─────────────
create table public.marathon_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  race_name text not null check (char_length(race_name) between 1 and 120),
  race_location text check (char_length(race_location) <= 120),
  race_date date not null,
  first_marathon boolean not null default true,
  target_finish_seconds integer check (target_finish_seconds between 7200 and 32400),
  goal_type text not null check (goal_type in ('finish', 'improve', 'target_time', 'personal_best')),
  programme_duration smallint not null check (programme_duration in (12, 16, 20, 24, 26, 52)), -- weeks
  intensity_preference text not null default 'balanced' check (intensity_preference in ('conservative', 'balanced', 'ambitious')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (goal_type <> 'target_time' or target_finish_seconds is not null)
);
create unique index marathon_goals_one_active on public.marathon_goals (user_id) where is_active;

create table public.training_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.marathon_goals (id) on delete cascade,
  plan_name text not null,
  start_date date not null,
  end_date date not null,
  status text not null default 'active' check (status in ('active', 'paused', 'superseded', 'completed')),
  plan_version integer not null default 1,
  assessment jsonb not null default '{}',
  needs_review boolean not null default false,
  review_reason text,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date > start_date)
);
create unique index training_plans_one_current on public.training_plans (user_id) where status in ('active', 'paused');
create index training_plans_goal on public.training_plans (goal_id);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.training_plans (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  scheduled_date date not null,
  week_number smallint not null check (week_number between 1 and 60),
  phase text not null check (phase in ('base', 'aerobic', 'specific', 'peak', 'taper', 'race')),
  workout_type text not null check (workout_type in (
    'easy', 'recovery', 'long', 'marathon_pace', 'tempo', 'threshold', 'intervals', 'hills',
    'progression', 'rest', 'strength', 'mobility', 'cross_training', 'race')),
  title text not null,
  description text not null,             -- purpose of the session
  coaching_notes text not null default '',
  target_distance numeric(5,2) check (target_distance between 0 and 60),
  target_duration_seconds integer check (target_duration_seconds between 0 and 43200),
  target_pace_min integer,               -- fast end, sec/km. Null when evidence is insufficient
  target_pace_max integer,               -- slow end, sec/km
  pace_estimated boolean not null default true,
  effort_min smallint check (effort_min between 1 and 10),
  effort_max smallint check (effort_max between 1 and 10),
  hr_min smallint, hr_max smallint,
  intensity text not null check (intensity in ('rest', 'easy', 'moderate', 'hard')),
  warmup text not null default '',
  main_set text not null default '',
  recovery_intervals text,
  cooldown text not null default '',
  completion_status public.workout_status not null default 'planned',
  adjusted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, scheduled_date) deferrable initially deferred,
  check (target_pace_min is null or target_pace_min <= target_pace_max)
);
create index workouts_plan on public.workouts (plan_id, scheduled_date);

create table public.workout_results (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null unique references public.workouts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  actual_distance numeric(6,2) check (actual_distance between 0 and 250),
  actual_duration_seconds integer check (actual_duration_seconds between 0 and 172800),
  average_pace integer generated always as (
    case when actual_distance > 0 and actual_duration_seconds > 0 then round(actual_duration_seconds / actual_distance)::int end) stored,
  average_heart_rate smallint check (average_heart_rate between 40 and 230),
  perceived_effort smallint check (perceived_effort between 1 and 10),
  completion_status public.workout_status not null check (completion_status <> 'planned'),
  pain_reported text not null default 'none' check (pain_reported in ('none', 'niggle', 'altered_stride', 'urgent')),
  notes text check (char_length(notes) <= 1000),
  recorded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workout_results_user on public.workout_results (user_id, recorded_at desc);

-- A workout's status is only ever derived from a logged result, never from being opened.
create or replace function public.sync_workout_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    update public.workouts set completion_status = 'planned' where id = old.workout_id and user_id = old.user_id;
    return old;
  end if;
  update public.workouts set completion_status = new.completion_status where id = new.workout_id and user_id = new.user_id;
  return new;
end $$;
create trigger workout_results_sync after insert or update or delete on public.workout_results
  for each row execute function public.sync_workout_status();

create table public.daily_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  checkin_date date not null,
  sleep_duration numeric(3,1) check (sleep_duration between 0 and 24),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  energy_level smallint check (energy_level between 1 and 5),
  soreness_level smallint check (soreness_level between 1 and 5),   -- 5 = very sore
  stress_level smallint check (stress_level between 1 and 5),       -- 5 = very stressed
  recovery_rating smallint check (recovery_rating between 1 and 5),
  pain_reported text not null default 'none' check (pain_reported in ('none', 'niggle', 'altered_stride', 'urgent')),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, checkin_date)
);

-- Every proposed plan change, whoever proposed it. Nothing touches workouts until the user confirms.
create table public.plan_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid not null references public.training_plans (id) on delete cascade,
  source text not null check (source in ('engine', 'coach', 'runner')),
  level smallint not null check (level between 1 and 5),
  rule text not null,
  title text not null,
  reason text not null,
  changes jsonb not null default '[]',
  status text not null default 'pending' check (status in ('pending', 'applied', 'dismissed', 'expired')),
  expires_on date,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index plan_adjustments_user on public.plan_adjustments (user_id, status, created_at desc);
create index plan_adjustments_plan on public.plan_adjustments (plan_id);

create table public.race_day_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null unique references public.marathon_goals (id) on delete cascade,
  pacing_strategy text not null default 'even' check (pacing_strategy in ('even', 'negative', 'conservative_start')),
  planned_finish_seconds integer check (planned_finish_seconds between 7200 and 32400),
  fuel_products text check (char_length(fuel_products) <= 1000),
  fuel_strategy text check (char_length(fuel_strategy) <= 2000),
  fuel_interval_minutes smallint check (fuel_interval_minutes between 10 and 90),
  carbs_per_serving smallint check (carbs_per_serving between 5 and 100),
  hydration_notes text check (char_length(hydration_notes) <= 1000),
  travel_notes text check (char_length(travel_notes) <= 2000),
  race_notes text check (char_length(race_notes) <= 2000),
  kit_checklist jsonb not null default '[]',
  prep_checklist jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────── Commercial ─────────────
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  plan_type public.plan_tier not null default 'free',
  status text not null default 'none',   -- mirrors Stripe subscription status; 'none' when never subscribed
  billing_period text check (billing_period in ('month', 'year')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  past_due_since timestamptz,            -- start of the 7-day grace period after a failed payment
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.stripe_events (
  id text primary key, type text not null, processed_at timestamptz not null default now()
);

-- Admin-editable products and limits. Price IDs live here so no deploy is needed to change them.
create table public.plan_products (
  tier public.plan_tier primary key,
  name text not null,
  tagline text not null,
  price_month_cents integer check (price_month_cents >= 0),
  price_year_cents integer check (price_year_cents >= 0),
  stripe_price_month text,
  stripe_price_year text,
  visible_plan_weeks smallint,           -- null = whole plan
  coach_messages_per_month integer not null default 0,
  adaptive_training boolean not null default false,
  analytics_level text not null default 'basic' check (analytics_level in ('basic', 'full', 'advanced')),
  race_day_centre boolean not null default false,
  full_academy boolean not null default false,
  features text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create or replace function public.current_tier(p_user uuid) returns public.plan_tier
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.plan_type from public.subscriptions s
    where s.user_id = p_user
      and (s.status in ('active', 'trialing')
        or (s.status = 'past_due' and s.past_due_since > now() - interval '7 days'))
  ), 'free'::public.plan_tier)
$$;

-- ───────────── Integrations ─────────────
create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('garmin', 'apple_health', 'strava', 'whoop')),
  connection_status text not null default 'disconnected' check (connection_status in ('connected', 'disconnected', 'expired', 'error')),
  external_account_id text,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);
-- AES-256-GCM ciphertext only. No policy exists for this table, so only the service role can read it.
create table public.integration_credentials (
  integration_id uuid primary key references public.integrations (id) on delete cascade,
  access_token_enc text not null,
  refresh_token_enc text,
  expires_at timestamptz,
  scopes text,
  updated_at timestamptz not null default now()
);

-- ───────────── Notifications ─────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  message text not null,
  notification_type text not null check (notification_type in (
    'upcoming_workout', 'missed_workout', 'weekly_summary', 'checkin_reminder', 'recommendation', 'race_countdown', 'billing')),
  href text,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user on public.notifications (user_id, created_at desc);
create table public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  upcoming_workout boolean not null default true,
  missed_workout boolean not null default false,
  weekly_summary boolean not null default true,
  checkin_reminder boolean not null default true,
  recommendation boolean not null default true,
  race_countdown boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ───────────── Coach ─────────────
create table public.coach_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index coach_conversations_user on public.coach_conversations (user_id, updated_at desc);
create table public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 12000),
  adjustment_id uuid references public.plan_adjustments (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.coach_conversations (id, user_id) on delete cascade
);
create index coach_messages_conversation on public.coach_messages (conversation_id, created_at);
-- Audit trail for AI calls. Metadata only: never message text or health data.
create table public.ai_action_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  outcome text not null,
  model text,
  proposed_action text,
  input_tokens integer, output_tokens integer, latency_ms integer,
  created_at timestamptz not null default now()
);
create index ai_action_log_user on public.ai_action_log (user_id, created_at desc);

-- ───────────── Academy ─────────────
create table public.academy_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,100}$'),
  title text not null check (char_length(title) between 3 and 160),
  description text not null check (char_length(description) <= 400),
  category text not null,
  content text not null,
  reading_time smallint not null default 5 check (reading_time between 1 and 60),
  author text not null default 'Marathon IQ editorial',
  free_access boolean not null default false,
  published boolean not null default false,
  reviewed_at date,                       -- null until a qualified reviewer signs it off
  reviewed_by text,
  related_slugs text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index academy_articles_category on public.academy_articles (category) where published;

-- ───────────── Operations ─────────────
create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) <= 100),
  email text not null check (char_length(email) <= 200),
  topic text not null check (topic in ('support', 'billing', 'privacy', 'partnerships', 'other')),
  message text not null check (char_length(message) <= 4000),
  status text not null default 'open' check (status in ('open', 'in_progress', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.feature_flags (
  key text primary key check (key ~ '^[a-z0-9_]{2,60}$'),
  description text not null,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  event text not null,
  properties jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index analytics_events_event on public.analytics_events (event, created_at desc);
create index analytics_events_user on public.analytics_events (user_id, created_at desc);
create table public.app_errors (
  id uuid primary key default gen_random_uuid(),
  scope text not null, message text not null, digest text,
  created_at timestamptz not null default now()
);
create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  action text not null, target text,
  created_at timestamptz not null default now()
);
create table public.rate_limits (
  key text primary key, window_start timestamptz not null default now(), hits integer not null default 1
);

do $$ declare t text; begin
  foreach t in array array['profiles','user_consents','runner_background','training_availability','marathon_goals','training_plans',
    'workouts','workout_results','daily_checkins','race_day_plans','subscriptions','plan_products','integrations','integration_credentials',
    'notification_preferences','coach_conversations','academy_articles','support_requests','feature_flags'] loop
    execute format('create trigger %I_updated before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;
