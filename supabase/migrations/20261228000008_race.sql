-- Preparing for one particular race. Only adds columns, so the code before this keeps working on it.
alter table public.marathon_goals
  add column race_key text check (char_length(race_key) <= 40),                 -- a race from lib/race/catalogue.ts
  add column race_place_id integer check (race_place_id > 0),                   -- GeoNames id of the town, found in data/places.tsv.gz
  add column race_start_time text check (race_start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'), -- local time at the race
  add column course_terrain text check (course_terrain in ('flat', 'rolling', 'hilly')),
  -- Heights along the course and total climb, read from a file in the runner's browser. Never the route.
  add column course_profile jsonb check (jsonb_typeof(course_profile) = 'object' and jsonb_array_length(course_profile -> 'heights') = 44 and pg_column_size(course_profile) < 4000);
