-- Lets people start without confirming their email address, for as long as no email service is connected. Off unless an administrator turns it on.
insert into public.feature_flags (key, description, enabled) values
('instant_signup', 'New runners start straight away, without confirming their email address. Turn off once an email service is connected.', false)
on conflict (key) do nothing;
