-- Your own food figures.
--
-- The plan ships generic macros; brands differ. `foods` holds the difference
-- from the plan per food ("m:greek", "f:Whole eggs|3" -> {name, per, m}), and
-- `custom_foods` holds foods added by hand, which are stored whole.
--
-- Both live on the settings row rather than a table of their own: they are read
-- on every macro rollup, they are a handful of kilobytes at most, and keeping
-- them here means they conflict-resolve with the rest of settings under the same
-- last-write-wins stamp instead of needing rules of their own.
--
-- Safe to re-run, and safe to run against a database with data in it: existing
-- rows take the defaults, which mean "no edits".

alter table public.settings
  add column if not exists foods        jsonb not null default '{}'::jsonb,
  add column if not exists custom_foods jsonb not null default '[]'::jsonb;
