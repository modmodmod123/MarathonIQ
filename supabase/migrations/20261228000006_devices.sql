-- Device sync: Polar as a source, the device and start time of a run, and a quick way to find who a Garmin message is about.
alter type public.data_source add value if not exists 'polar';
alter table public.integrations drop constraint integrations_provider_check;
alter table public.integrations add constraint integrations_provider_check check (provider in ('garmin', 'apple_health', 'strava', 'whoop', 'polar'));
create index integrations_account on public.integrations (provider, external_account_id) where external_account_id is not null;

alter table public.running_history add column started_at timestamptz;
alter table public.running_history add column device text check (char_length(device) <= 80);

insert into public.feature_flags (key, description, enabled) values
('garmin', 'Garmin can be connected, when its credentials are configured.', true),
('polar', 'Polar can be connected, when its credentials are configured.', true)
on conflict (key) do nothing;
