-- A page the coach suggests opening, such as the marathon goal. The coach can never change these itself.
alter table public.coach_messages add column suggested_page text check (suggested_page in ('goal', 'availability', 'calendar', 'race_day', 'recovery'));

update public.plan_products set features = array_append(features, 'Four-week training report to print or download')
  where tier = 'elite' and not ('Four-week training report to print or download' = any (features));

-- Business figures for the admin overview. Totals only. Sign-up visits are counted without identifying anyone.
create or replace function public.admin_funnel() returns jsonb
language sql stable set search_path = '' as $$
  with paid as (select count(*) n from public.subscriptions where status in ('active', 'trialing', 'past_due') and plan_type <> 'free'),
    ended as (select count(*) n from public.analytics_events where event = 'subscription_cancelled' and created_at > now() - interval '30 days')
  select jsonb_build_object(
    'signup_visits_30d', (select count(*) from public.analytics_events where event = 'signup_viewed' and created_at > now() - interval '30 days'),
    'accounts_30d', (select count(*) from public.profiles where not is_demo and created_at > now() - interval '30 days'),
    'paid', (select n from paid), 'ended_30d', (select n from ended))
$$;
revoke execute on function public.admin_funnel() from public, anon, authenticated;
grant execute on function public.admin_funnel() to service_role;
