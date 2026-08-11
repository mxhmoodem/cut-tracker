-- Cut Tracker schema.
--
-- One row per user per calendar day (or per user, for settings). Every table is
-- protected by row-level security keyed on auth.uid(), so the anon key shipped to
-- the browser can only ever reach the signed-in user's own rows.
--
-- `updated_at` is the conflict-resolution field: the client sends its local edit
-- time and sync takes the later of the two sides per row. The column default is
-- only a fallback — every write from the app supplies it explicitly, because
-- letting the server stamp now() would discard the offline edit time and break
-- last-write-wins.

-- ---------------------------------------------------------------- settings ---
create table if not exists public.settings (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  targets        jsonb       not null,
  rotation       text[]      not null,
  latte_default  text        not null,
  units          text        not null check (units in ('kg', 'lb')),
  len            text        not null check (len in ('cm', 'in')),
  start_weight   numeric     not null,
  start_bf       numeric     not null,
  goal_bf        numeric     not null,
  start_date     date        not null,
  step_target    integer     not null,
  updated_at     timestamptz not null default now()
);

-- -------------------------------------------------------------------- days ---
create table if not exists public.days (
  user_id     uuid        not null references auth.users (id) on delete cascade,
  date        date        not null,
  steps       integer     not null default 0,
  strength    text        check (strength in ('held', 'lost')),
  -- component id -> swap member id, for this day only
  swaps       jsonb       not null default '{}'::jsonb,
  -- ids of meals ticked off
  done        text[]      not null default '{}',
  -- free-text entries used on flex days
  manual      jsonb       not null default '[]'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (user_id, date)
);

-- --------------------------------------------------------------- weigh-ins ---
create table if not exists public.weigh_ins (
  user_id     uuid        not null references auth.users (id) on delete cascade,
  date        date        not null,
  kg          numeric     not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, date)
);

-- ------------------------------------------------------------ measurements ---
create table if not exists public.measurements (
  user_id     uuid        not null references auth.users (id) on delete cascade,
  date        date        not null,
  waist_cm    numeric     not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, date)
);

-- Sync pulls everything for the user, ordered by date.
create index if not exists days_user_date_idx         on public.days (user_id, date);
create index if not exists weigh_ins_user_date_idx    on public.weigh_ins (user_id, date);
create index if not exists measurements_user_date_idx on public.measurements (user_id, date);

-- --------------------------------------------------------------------- RLS ---
alter table public.settings     enable row level security;
alter table public.days         enable row level security;
alter table public.weigh_ins    enable row level security;
alter table public.measurements enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['settings', 'days', 'weigh_ins', 'measurements'] loop
    execute format('drop policy if exists %I on public.%I', t || '_own', t);
    -- One policy covering every verb: a row is reachable only by its owner, and
    -- an insert or update may not hand it to anyone else.
    execute format($f$
      create policy %I on public.%I
        for all
        to authenticated
        using (user_id = (select auth.uid()))
        with check (user_id = (select auth.uid()))
    $f$, t || '_own', t);
  end loop;
end $$;
