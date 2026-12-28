-- Row Level Security and server-only operations.
-- Rule of thumb: runners write what they report about themselves; the server writes everything it must validate first
-- (plans, workouts, adjustments, subscriptions, notifications, credentials).
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- Tables the runner fully owns.
do $$ declare t text; begin
  foreach t in array array['runner_metrics','runner_background','training_availability','race_performances','running_history',
    'daily_checkins','workout_results','coach_conversations'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "own select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy "own delete" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
  foreach t in array array['runner_metrics','runner_background','training_availability','race_performances','running_history',
    'daily_checkins','coach_conversations'] loop
    execute format('create policy "own insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Results must also point at a workout the runner owns.
create policy "own insert" on public.workout_results for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid())));
create policy "own update" on public.workout_results for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid())));

-- Profiles: column-level grants keep user_id and is_demo out of reach.
grant select on public.profiles to authenticated;
grant update (first_name, date_of_birth, sex_information, gender_information, height, weight, preferred_units, country, timezone,
  onboarding_step, onboarding_completed) on public.profiles to authenticated;
create policy "own select" on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy "own update" on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update on public.user_consents, public.marathon_goals, public.race_day_plans, public.notification_preferences to authenticated;
do $$ declare t text; begin
  foreach t in array array['user_consents','marathon_goals','notification_preferences'] loop
    execute format('create policy "own select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
    execute format('create policy "own insert" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "own update" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
create policy "own select" on public.race_day_plans for select to authenticated using (user_id = (select auth.uid()));
create policy "own insert" on public.race_day_plans for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.marathon_goals g where g.id = goal_id and g.user_id = (select auth.uid())));
create policy "own update" on public.race_day_plans for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.marathon_goals g where g.id = goal_id and g.user_id = (select auth.uid())));

-- Read-only to the runner; the server writes after validation.
grant select on public.training_plans, public.plan_adjustments, public.subscriptions, public.integrations, public.coach_messages to authenticated;
do $$ declare t text; begin
  foreach t in array array['training_plans','plan_adjustments','subscriptions','integrations','coach_messages'] loop
    execute format('create policy "own select" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;
grant select on public.user_roles to authenticated;
create policy "own select" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

grant select, update (read_at), delete on public.notifications to authenticated;
create policy "own select" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "own update" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own delete" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

-- Products and limits are public information.
grant select on public.plan_products to anon, authenticated;
create policy "public read" on public.plan_products for select to anon, authenticated using (true);
grant select on public.feature_flags to anon, authenticated;
create policy "public read" on public.feature_flags for select to anon, authenticated using (true);

-- Free-tier plan preview is enforced in the database, not only in the interface.
create or replace function public.can_see_week(p_week smallint) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_week <= coalesce((select visible_plan_weeks from public.plan_products where tier = public.current_tier((select auth.uid()))), 1000)
$$;
grant select on public.workouts to authenticated;
create policy "own visible weeks" on public.workouts for select to authenticated
  using (user_id = (select auth.uid()) and (completion_status <> 'planned' or public.can_see_week(week_number)));

-- Academy: metadata is public through a view-like RPC; bodies depend on tier.
grant select on public.academy_articles to anon, authenticated;
create policy "published by tier" on public.academy_articles for select to anon, authenticated
  using (published and (free_access or coalesce(
    (select full_academy from public.plan_products where tier = public.current_tier((select auth.uid()))), false)));
create or replace function public.academy_index()
returns table (slug text, title text, description text, category text, reading_time smallint, free_access boolean, reviewed_at date)
language sql stable security definer set search_path = '' as $$
  select slug, title, description, category, reading_time, free_access, reviewed_at
  from public.academy_articles where published order by category, title
$$;

-- ───────────── Signup ─────────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb); v text := coalesce(m->>'consent_version', 'unknown');
begin
  insert into public.profiles (user_id, first_name, country, preferred_units, timezone) values (
    new.id,
    coalesce(nullif(left(trim(m->>'first_name'), 60), ''), 'Runner'),
    case when m->>'country' ~ '^[A-Z]{2}$' then m->>'country' end,
    case when m->>'preferred_units' = 'imperial' then 'imperial' else 'metric' end,
    coalesce(left(m->>'timezone', 64), 'UTC'));
  insert into public.user_consents (user_id, consent_type, granted, consent_version) values
    (new.id, 'terms', coalesce((m->>'terms')::boolean, false), v),
    (new.id, 'privacy', coalesce((m->>'terms')::boolean, false), v),
    (new.id, 'marketing', coalesce((m->>'marketing')::boolean, false), v);
  insert into public.subscriptions (user_id) values (new.id);
  insert into public.notification_preferences (user_id) values (new.id);
  insert into public.analytics_events (user_id, event) values (new.id, 'account_created');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────── Server-only operations ─────────────
-- Saves a validated plan atomically: supersedes the old one, keeps completed work, replaces only future planned sessions.
create or replace function public.save_training_plan(p_user uuid, p_goal uuid, p_plan jsonb, p_workouts jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare v_plan uuid; v_version int; v_start date := (p_plan->>'start_date')::date; v_from date := (p_plan->>'replace_from')::date;
begin
  if not exists (select 1 from public.marathon_goals where id = p_goal and user_id = p_user and is_active) then
    raise exception 'goal_not_found';
  end if;
  perform pg_advisory_xact_lock(hashtext('plan:' || p_user::text));
  select coalesce(max(plan_version), 0) + 1 into v_version from public.training_plans where user_id = p_user;
  update public.training_plans set status = 'superseded' where user_id = p_user and status in ('active', 'paused');
  update public.plan_adjustments set status = 'expired', resolved_at = now() where user_id = p_user and status = 'pending';
  delete from public.workouts where user_id = p_user and completion_status = 'planned' and scheduled_date >= v_from;
  insert into public.training_plans (user_id, goal_id, plan_name, start_date, end_date, plan_version, assessment)
    values (p_user, p_goal, p_plan->>'plan_name', v_start, (p_plan->>'end_date')::date, v_version, p_plan->'assessment')
    returning id into v_plan;
  insert into public.workouts (plan_id, user_id, scheduled_date, week_number, phase, workout_type, title, description, coaching_notes,
      target_distance, target_duration_seconds, target_pace_min, target_pace_max, pace_estimated, effort_min, effort_max, hr_min, hr_max,
      intensity, warmup, main_set, recovery_intervals, cooldown)
    select v_plan, p_user, w.scheduled_date, w.week_number, w.phase, w.workout_type, w.title, w.description, coalesce(w.coaching_notes, ''),
      w.target_distance, w.target_duration_seconds, w.target_pace_min, w.target_pace_max, coalesce(w.pace_estimated, true), w.effort_min, w.effort_max,
      w.hr_min, w.hr_max, w.intensity, coalesce(w.warmup, ''), coalesce(w.main_set, ''), w.recovery_intervals, coalesce(w.cooldown, '')
    from jsonb_populate_recordset(null::public.workouts, p_workouts) w
    where w.scheduled_date >= v_from and not exists (
      select 1 from public.workouts e where e.user_id = p_user and e.scheduled_date = w.scheduled_date);
  return v_plan;
end $$;

-- Applies an already validated set of changes to planned workouts, and resolves the adjustment, atomically.
create or replace function public.apply_adjustment(p_user uuid, p_adjustment uuid, p_workouts jsonb) returns int
language plpgsql set search_path = '' as $$
declare n int; v_expected int := jsonb_array_length(p_workouts);
begin
  update public.plan_adjustments set status = 'applied', resolved_at = now()
    where id = p_adjustment and user_id = p_user and status = 'pending';
  if not found then raise exception 'adjustment_not_pending'; end if;
  update public.workouts t set scheduled_date = w.scheduled_date, week_number = w.week_number, phase = w.phase, workout_type = w.workout_type,
      title = w.title, description = w.description, coaching_notes = w.coaching_notes, target_distance = w.target_distance,
      target_duration_seconds = w.target_duration_seconds, target_pace_min = w.target_pace_min, target_pace_max = w.target_pace_max,
      effort_min = w.effort_min, effort_max = w.effort_max, hr_min = w.hr_min, hr_max = w.hr_max, intensity = w.intensity,
      warmup = w.warmup, main_set = w.main_set, recovery_intervals = w.recovery_intervals, cooldown = w.cooldown, adjusted = true
    from jsonb_populate_recordset(null::public.workouts, p_workouts) w
    where t.id = w.id and t.user_id = p_user and t.completion_status = 'planned';
  get diagnostics n = row_count;
  if n <> v_expected then raise exception 'workouts_changed'; end if;
  return n;
end $$;

create or replace function public.check_rate_limit(p_key text, p_max int, p_window_seconds int) returns boolean
language plpgsql set search_path = '' as $$
declare v_hits int;
begin
  insert into public.rate_limits as r (key) values (p_key)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- Aggregates only. Small groups are not broken out, and no individual's health data is reachable from here.
create or replace function public.admin_stats() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'accounts', (select count(*) from public.profiles where not is_demo),
    'onboarded', (select count(*) from public.profiles where onboarding_completed and not is_demo),
    'plans_generated', (select count(distinct user_id) from public.training_plans),
    'weekly_active', (select count(distinct user_id) from public.analytics_events where created_at > now() - interval '7 days'),
    'monthly_active', (select count(distinct user_id) from public.analytics_events where created_at > now() - interval '30 days'),
    'retained_month', (select count(distinct a.user_id) from public.analytics_events a join public.profiles p on p.user_id = a.user_id
      where a.created_at > now() - interval '30 days' and p.created_at < now() - interval '30 days'),
    'eligible_month', (select count(*) from public.profiles where created_at < now() - interval '30 days'),
    'due_30d', (select count(*) from public.workouts where scheduled_date between current_date - 30 and current_date - 1 and workout_type <> 'rest'),
    'done_30d', (select count(*) from public.workouts where scheduled_date between current_date - 30 and current_date - 1 and workout_type <> 'rest' and completion_status in ('completed', 'partial')),
    'premium', (select count(*) from public.subscriptions where status in ('active', 'trialing') and plan_type = 'premium'),
    'elite', (select count(*) from public.subscriptions where status in ('active', 'trialing') and plan_type = 'elite'),
    'cancelled_30d', (select count(*) from public.analytics_events where event = 'subscription_cancelled' and created_at > now() - interval '30 days'),
    'coach_users_30d', (select count(distinct user_id) from public.ai_action_log where created_at > now() - interval '30 days'),
    'open_support', (select count(*) from public.support_requests where status <> 'closed'),
    'errors_7d', (select count(*) from public.app_errors where created_at > now() - interval '7 days'),
    'events', (select coalesce(jsonb_object_agg(event, n), '{}') from (
      select event, count(*) n from public.analytics_events where created_at > now() - interval '30 days' group by event) e),
    'integrations', (select coalesce(jsonb_agg(jsonb_build_object('provider', provider, 'status', connection_status, 'count', n, 'last_sync', ls)), '[]') from (
      select provider, connection_status, count(*) n, max(last_sync_at) ls from public.integrations group by 1, 2) i))
$$;

-- Data retention, called daily by the scheduled job.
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
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function public.is_admin(), public.can_see_week(smallint) to authenticated;
grant execute on function public.current_tier(uuid) to anon, authenticated; -- used inside policies
grant execute on function public.academy_index() to anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
