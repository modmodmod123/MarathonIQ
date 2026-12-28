-- Subscription products and feature flags. Prices and limits can be changed later in the admin area.
-- Stripe price ids are added there too (or in SQL), because they differ between test and live mode.
insert into public.plan_products (tier, name, tagline, price_month_cents, price_year_cents, visible_plan_weeks, coach_messages_per_month, adaptive_training, analytics_level, race_day_centre, full_academy, features) values
('free', 'Free', 'See your plan and start training.', 0, null, 4, 0, false, 'basic', false, false, array[
  'Full runner profile and fitness inputs', 'The first 4 weeks of your personalised plan', 'Calendar, workout pages and session logging', 'Daily recovery check-in', 'Weekly mileage and completion charts', 'Selected Academy articles']),
('premium', 'Premium', 'Your whole plan, adapting as you train.', 999, 7999, null, 100, true, 'full', true, true, array[
  'Everything in Free', 'Your complete plan, up to 12 months', 'Adaptive training suggestions', 'AI coach, 100 messages a month', 'Full analytics and marathon prediction', 'Race-day centre with splits and fuelling', 'Complete Marathon Academy']),
('elite', 'Elite', 'More coaching and deeper analysis.', 1999, null, null, 400, true, 'advanced', true, true, array[
  'Everything in Premium', 'AI coach, 400 messages a month', 'Training-load and heart-rate analysis', 'Pacing strategy comparison'])
on conflict (tier) do nothing;

insert into public.feature_flags (key, description, enabled) values
('coach', 'AI coach is available. Turn off to stop all requests to the AI provider.', true),
('checkout', 'New subscriptions can be bought. Existing subscribers can always manage theirs.', true),
('whoop', 'WHOOP can be connected, when its credentials are configured.', true),
('signup', 'New accounts can be created.', true)
on conflict (key) do nothing;
