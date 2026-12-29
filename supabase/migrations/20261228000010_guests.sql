-- Guests: accounts without a real email address. The marker is in app_metadata, which only the server can change.

-- Guests who have not been back for 60 days, as long as their login cookie lasts. Nobody can reach that data any more.
create or replace function public.stale_guests() returns setof uuid
language sql security definer set search_path = '' as $$
  select u.id from auth.users u
  where u.raw_app_meta_data ->> 'guest' = 'true' and u.created_at < now() - interval '60 days'
    and not exists (select 1 from auth.sessions s where s.user_id = u.id
      and greatest(s.created_at, coalesce(s.refreshed_at at time zone 'utc', s.created_at)) > now() - interval '60 days')
  limit 500;
$$;
-- A guest who adds an email address still has to confirm it, unless instant sign-up is on.
create or replace function public.require_email_confirmation(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update auth.users set email_confirmed_at = null where id = p_user;
$$;
revoke execute on function public.stale_guests(), public.require_email_confirmation(uuid) from public, anon, authenticated;
grant execute on function public.stale_guests(), public.require_email_confirmation(uuid) to service_role;
