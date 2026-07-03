-- Virtual Pet Game — initial schema.
-- Every table gets RLS as defense in depth: the API routes (service role)
-- do the real validation; RLS guarantees the anon/authenticated roles can
-- never write game state directly even if a client bug ships.

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-zA-Z0-9_]{3,20}$'),
  coins bigint not null default 150 check (coins >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: users read own"
  on public.profiles for select
  using (auth.uid() = id);

-- No insert/update/delete policies: profile creation happens via trigger,
-- all mutations via service-role API routes.

-- Auto-create a profile when a user signs up. Username arrives via
-- auth signup metadata; it was validated server-side before signup.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, coins)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', 'player_' || substr(new.id::text, 1, 8)),
    150
  );
  insert into public.transactions (user_id, delta, reason)
  values (new.id, 150, 'starting_balance');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -------------------------------------------------------------------- pets
create table public.pets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  species text not null,
  name text not null check (char_length(name) between 2 and 24),
  hunger int not null default 80 check (hunger between 0 and 100),
  happiness int not null default 80 check (happiness between 0 and 100),
  stats_updated_at timestamptz not null default now(),
  last_fed_at timestamptz,
  last_played_at timestamptz,
  sprite_url text,
  created_at timestamptz not null default now(),
  -- v1: one pet per player. Dropping this constraint later enables
  -- multi-pet without a schema rewrite.
  constraint one_pet_per_user unique (user_id)
);

alter table public.pets enable row level security;

create policy "pets: users read own"
  on public.pets for select
  using (auth.uid() = user_id);

-- ------------------------------------------------------------------- items
create table public.items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  kind text not null check (kind in ('food', 'toy')),
  price int not null check (price > 0),
  hunger_effect int not null default 0,
  happiness_effect int not null default 0,
  emoji text not null default '🎁',
  created_at timestamptz not null default now()
);

alter table public.items enable row level security;

-- Item catalog is public data (shop is browsable pre-purchase).
create policy "items: anyone can read"
  on public.items for select
  using (true);

-- --------------------------------------------------------- inventory_items
create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id uuid not null references public.items (id),
  quantity int not null default 0 check (quantity >= 0),
  unique (user_id, item_id)
);

alter table public.inventory_items enable row level security;

create policy "inventory: users read own"
  on public.inventory_items for select
  using (auth.uid() = user_id);

-- ------------------------------------------------------------ transactions
-- Append-only currency ledger. No update/delete policies for any role, and
-- a trigger blocks them even for the service role.
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta bigint not null,
  reason text not null check (reason in
    ('starting_balance', 'minigame_reward', 'shop_purchase', 'adoption_gift')),
  ref_id uuid,
  idempotency_key uuid unique,
  created_at timestamptz not null default now()
);

create index transactions_user_created_idx
  on public.transactions (user_id, created_at desc);

alter table public.transactions enable row level security;

create policy "transactions: users read own"
  on public.transactions for select
  using (auth.uid() = user_id);

create function public.forbid_change()
returns trigger
language plpgsql
as $$
begin
  raise exception 'this table is append-only';
end;
$$;

create trigger transactions_append_only
  before update or delete on public.transactions
  for each row execute function public.forbid_change();

-- ----------------------------------------------------------- minigame_runs
-- Raw submitted events + server-computed reward, kept for auditing.
create table public.minigame_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_key text not null,
  status text not null default 'started' check (status in ('started', 'completed', 'rejected')),
  events jsonb,
  reward int,
  reject_reason text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index minigame_runs_user_idx on public.minigame_runs (user_id, started_at desc);

alter table public.minigame_runs enable row level security;

create policy "minigame_runs: users read own"
  on public.minigame_runs for select
  using (auth.uid() = user_id);

-- ------------------------------------------------------------ donation_log
-- Append-only, manually maintained record of confirmed donations to the
-- supported animal welfare organization. Powers the public "€X raised so
-- far" counter. Deliberately not tied to any in-app payment flow.
create table public.donation_log (
  id uuid primary key default gen_random_uuid(),
  amount_cents int not null check (amount_cents > 0),
  note text not null default '',
  donated_at date not null default current_date,
  created_at timestamptz not null default now()
);

alter table public.donation_log enable row level security;

create policy "donations: anyone can read"
  on public.donation_log for select
  using (true);

create trigger donation_log_append_only
  before update or delete on public.donation_log
  for each row execute function public.forbid_change();

-- --------------------------------------------------------- security_events
-- Auth failures, rate-limit hits, rejected minigame runs, anomaly flags.
-- Reviewable via the Supabase dashboard; no client access at all.
create table public.security_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  user_id uuid,
  ip text,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index security_events_type_idx on public.security_events (event_type, created_at desc);

alter table public.security_events enable row level security;
-- No policies: only the service role can touch this table.

-- ------------------------------------------------------------- seed: items
insert into public.items (slug, name, description, kind, price, hunger_effect, happiness_effect, emoji) values
  ('crunchy-kibble', 'Crunchy Kibble', 'A reliable, balanced meal. Nothing fancy, always appreciated.', 'food', 10, 20, 0, '🥣'),
  ('berry-basket', 'Berry Basket', 'Sweet forest berries. A favourite of birds and dragons alike.', 'food', 18, 30, 5, '🍓'),
  ('honey-cake', 'Honey Cake', 'A special-occasion treat that fills the belly and the heart.', 'food', 25, 40, 10, '🍰'),
  ('bouncy-ball', 'Bouncy Ball', 'Simple. Bouncy. Endlessly entertaining.', 'toy', 15, 0, 20, '⚽'),
  ('squeaky-star', 'Squeaky Star', 'It squeaks! Every squeak is pure joy.', 'toy', 22, 0, 30, '⭐'),
  ('cozy-blanket', 'Cozy Blanket', 'For the sleepy pet who deserves the softest nap.', 'toy', 30, 5, 35, '🧸');
