-- Rope Drop: reference schema for Neon Postgres.
-- Use as the source for Drizzle table definitions; run as-is to create a dev database.
-- Every table carries household_id. All queries must filter by the signed-in user's household.

create extension if not exists pgcrypto;

create table household (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table app_user (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  email text not null unique,
  name text,
  created_at timestamptz not null default now()
);

create table trip (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  title text not null,
  start_date date not null,
  end_date date not null,
  home_airport text,
  currency_home text not null default 'GBP',
  currency_trip text not null default 'USD',
  updated_at timestamptz not null default now()
);

create table traveller (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  name text not null,
  is_adult boolean not null default true,
  height_cm integer,                      -- measured; drives ride eligibility
  dining_band text not null default 'adult' check (dining_band in ('adult','child','under3')),
  updated_at timestamptz not null default now()
);

create table flight (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  airline text, flight_no text,
  dep_airport text not null, arr_airport text not null,
  sched_dep_utc timestamptz not null, sched_arr_utc timestamptz not null,
  dep_tz text not null default 'Europe/London', arr_tz text not null default 'America/New_York',
  booking_ref text, seats text, baggage text,
  status_cache jsonb, status_fetched_at timestamptz,
  updated_at timestamptz not null default now()
);

create table stay (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  kind text not null check (kind in ('disney_resort','villa','hotel')),
  name text not null, address text,
  check_in date not null, check_out date not null,
  booking_ref text, notes text,
  perk_early_entry boolean not null default false,
  perk_ll_7day boolean not null default false,
  perk_adr_60plus10 boolean not null default false,
  photo_blob_url text,
  updated_at timestamptz not null default now()
);

create table ticket (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  traveller_id uuid not null references traveller(id) on delete cascade,
  product text not null,                  -- e.g. '14-Day Magic Ticket'
  first_use_date date, valid_days integer not null default 18, park_days integer not null default 14,
  booking_ref text,
  updated_at timestamptz not null default now()
);

create table transport (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  kind text not null check (kind in ('car_hire','transfer','parking')),
  provider text, pickup_at timestamptz, dropoff_at timestamptz, booking_ref text, notes text,
  updated_at timestamptz not null default now()
);

-- Reference data (seeded, editable)
create table park (
  id text primary key,                    -- 'mk','epcot','studios','ak','springs','rest'
  name text not null,
  ext_id text,                            -- ThemeParks.wiki entity id
  color_token text not null               -- design token name, e.g. 'park-mk'
);

create table attraction (
  id uuid primary key default gen_random_uuid(),
  park_id text not null references park(id),
  ext_id text,                            -- ThemeParks.wiki entity id
  name text not null, land text,
  kind text not null default 'ride' check (kind in ('ride','show','meet','other')),
  min_height_cm integer,                  -- null = any height
  ll_type text not null default 'none' check (ll_type in ('none','multi','single')),
  rider_switch boolean not null default false,
  indoor boolean not null default false,
  last_verified date
);

create table park_day (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  day date not null,
  park_id text references park(id),
  second_park_id text references park(id),
  opens_at time, closes_at time, early_entry_at time,
  crowd_score integer check (crowd_score between 1 and 10),
  transport_mode text check (transport_mode in ('bus','boat','car','walk','skyliner','monorail')),
  weather_cache jsonb, notes text,
  updated_at timestamptz not null default now(),
  unique (trip_id, day)
);

create table ride_pref (                  -- must-do / nice / skip per trip
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  attraction_id uuid not null references attraction(id),
  priority text not null check (priority in ('must','nice','skip')),
  unique (trip_id, attraction_id)
);

create table plan_step (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  park_day_id uuid not null references park_day(id) on delete cascade,
  position integer not null,
  kind text not null check (kind in ('ride','meal','break','show','travel')),
  attraction_id uuid references attraction(id),
  title text,
  target_time time,
  ll_window_start time, ll_window_end time,
  status text not null default 'planned' check (status in ('planned','done','skipped')),
  actual_wait_min integer,
  updated_at timestamptz not null default now()
);

create table reservation (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  kind text not null check (kind in ('dining','lightning_lane','party','experience')),
  venue text not null, attraction_id uuid references attraction(id),
  starts_at timestamptz not null, ends_at timestamptz,
  party_size integer, confirmation text, cost_usd numeric(10,2), cancel_by timestamptz, notes text,
  updated_at timestamptz not null default now()
);

create table dining_plan (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  stay_id uuid not null references stay(id) on delete cascade,
  plan_type text not null default 'quick_service',
  nights integer not null,
  qs_per_night integer not null default 2,
  snack_per_night integer not null default 1,
  price_adult_usd numeric(10,2), price_child_usd numeric(10,2),
  expires_on date not null
);

create table restaurant (
  id uuid primary key default gen_random_uuid(),
  name text not null, park_id text references park(id), location text,
  service_type text not null check (service_type in ('quick_service','table_service','snack','lounge')),
  accepts_plan boolean not null default true,
  has_kids_menu boolean not null default true,
  mobile_order boolean not null default false,
  last_verified date
);

create table menu_item (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurant(id) on delete cascade,
  name text not null, price_usd numeric(10,2),
  credit_type text check (credit_type in ('qs','snack')),
  kids boolean not null default false
);

create table meal (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  park_day_id uuid references park_day(id),
  restaurant_id uuid references restaurant(id),
  title text, eaten_at timestamptz not null default now(),
  cash_value_usd numeric(10,2), notes text, photo_blob_url text,
  updated_at timestamptz not null default now()
);

-- Ledger: +granted at check-in, -used per meal. Balance = sum(delta).
create table credit_entry (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  dining_plan_id uuid not null references dining_plan(id) on delete cascade,
  band text not null check (band in ('adult','child','any')),
  credit_type text not null check (credit_type in ('qs','snack','mug')),
  delta integer not null,
  meal_id uuid references meal(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table deadline (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  title text not null,
  rule text,                              -- e.g. 'resort_check_in - 60d @ 06:00 America/New_York'; null = manual date
  due_at_utc timestamptz not null,
  done boolean not null default false,
  reminder_sent_at timestamptz,
  updated_at timestamptz not null default now()
);

create table budget_item (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  category text not null, title text not null,
  amount numeric(10,2) not null, currency text not null, fx_rate numeric(10,6),
  paid boolean not null default false, paid_by uuid references app_user(id),
  updated_at timestamptz not null default now()
);

create table document (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  traveller_id uuid references traveller(id),
  kind text not null,                     -- 'esta','insurance','confirmation','ticket','other'
  title text not null, blob_url text, expires_on date,
  offline_pinned boolean not null default true,
  updated_at timestamptz not null default now()
);

create table packing_item (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  trip_id uuid not null references trip(id) on delete cascade,
  traveller_id uuid references traveller(id),
  list text not null, title text not null, packed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table memory (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references household(id),
  park_day_id uuid references park_day(id),
  blob_url text not null, caption text,
  created_at timestamptz not null default now()
);

create table park_event (                 -- closures, refurbishments, party nights
  id uuid primary key default gen_random_uuid(),
  park_id text references park(id), attraction_id uuid references attraction(id),
  kind text not null check (kind in ('refurb','party','festival','closure')),
  title text not null, starts_on date not null, ends_on date, last_verified date
);

create table push_subscription (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_user(id) on delete cascade,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);

create index on park_day (trip_id, day);
create index on plan_step (park_day_id, position);
create index on credit_entry (dining_plan_id);
create index on deadline (trip_id, due_at_utc);

insert into park (id, name, color_token) values
  ('mk','Magic Kingdom','park-mk'),
  ('epcot','EPCOT','park-epcot'),
  ('studios','Hollywood Studios','coral'),
  ('ak','Animal Kingdom','jungle'),
  ('springs','Disney Springs','lagoon'),
  ('rest','Rest or travel day','gold-700');
