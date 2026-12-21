-- AdaEduGames Supabase Schema & Row Level Security
-- Applied to project: gskwyzocjhclgilpkurv

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 40),
  avatar text not null default '🦉',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists players_user_id_idx on public.players (user_id);
create unique index if not exists players_one_default_per_user_idx
  on public.players (user_id)
  where (is_default = true);

create table if not exists public.game_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  game_id text not null check (char_length(trim(game_id)) between 1 and 40),
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (player_id, game_id)
);

create index if not exists game_settings_user_id_idx on public.game_settings (user_id);
create index if not exists game_settings_player_id_idx on public.game_settings (player_id);

create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  game_id text not null check (char_length(trim(game_id)) between 1 and 40),
  level_label text not null default 'default',
  mode_key text not null default 'default',
  config jsonb not null default '{}'::jsonb,
  score integer not null check (score >= 0),
  total_rounds integer not null check (total_rounds > 0),
  accuracy_pct numeric(5,2) not null check (accuracy_pct >= 0 and accuracy_pct <= 100),
  duration_ms integer not null check (duration_ms >= 0),
  avg_round_ms integer not null check (avg_round_ms >= 0),
  rounds_log jsonb not null default '[]'::jsonb,
  played_at timestamptz not null default now()
);

create index if not exists game_sessions_user_id_idx on public.game_sessions (user_id);
create index if not exists game_sessions_player_played_idx on public.game_sessions (player_id, played_at desc);
create index if not exists game_sessions_player_game_idx on public.game_sessions (player_id, game_id, played_at desc);

create table if not exists public.game_high_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  game_id text not null check (char_length(trim(game_id)) between 1 and 40),
  mode_key text not null default 'default',
  best_score integer not null check (best_score >= 0),
  best_total_rounds integer not null check (best_total_rounds > 0),
  best_accuracy_pct numeric(5,2) not null check (best_accuracy_pct >= 0 and best_accuracy_pct <= 100),
  fastest_duration_ms integer not null check (fastest_duration_ms >= 0),
  games_played integer not null default 1 check (games_played >= 1),
  last_played_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (player_id, game_id, mode_key)
);

create index if not exists game_high_scores_user_id_idx on public.game_high_scores (user_id);
create index if not exists game_high_scores_player_id_idx on public.game_high_scores (player_id);

alter table public.players enable row level security;
alter table public.game_settings enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_high_scores enable row level security;

revoke all on public.players, public.game_settings, public.game_sessions, public.game_high_scores from public, anon;
grant select, insert, update, delete on public.players, public.game_settings, public.game_sessions, public.game_high_scores to authenticated;

create policy "players_select_own" on public.players
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "players_insert_own" on public.players
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "players_update_own" on public.players
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "players_delete_own" on public.players
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "game_settings_select_own" on public.game_settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "game_settings_insert_own" on public.game_settings
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.players p
      where p.id = player_id and p.user_id = (select auth.uid())
    )
  );

create policy "game_settings_update_own" on public.game_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.players p
      where p.id = player_id and p.user_id = (select auth.uid())
    )
  );

create policy "game_settings_delete_own" on public.game_settings
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "game_sessions_select_own" on public.game_sessions
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "game_sessions_insert_own" on public.game_sessions
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.players p
      where p.id = player_id and p.user_id = (select auth.uid())
    )
  );

create policy "game_sessions_update_own" on public.game_sessions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.players p
      where p.id = player_id and p.user_id = (select auth.uid())
    )
  );

create policy "game_sessions_delete_own" on public.game_sessions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "game_high_scores_select_own" on public.game_high_scores
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "game_high_scores_insert_own" on public.game_high_scores
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.players p
      where p.id = player_id and p.user_id = (select auth.uid())
    )
  );

create policy "game_high_scores_update_own" on public.game_high_scores
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.players p
      where p.id = player_id and p.user_id = (select auth.uid())
    )
  );

create policy "game_high_scores_delete_own" on public.game_high_scores
  for delete to authenticated
  using ((select auth.uid()) = user_id);
