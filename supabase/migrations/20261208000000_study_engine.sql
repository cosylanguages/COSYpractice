-- COSYpractice study engine: per-learner progress for logged-in users.
-- Free (anonymous) users never touch these tables; their progress stays in the browser.
--
-- Apply with the Supabase CLI (`supabase db push`) or paste into the SQL editor.
-- Every table is protected by row level security: a learner can only see and change their own rows.

create table if not exists public.study_card_state (
  user_id       uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  card_id       text        not null check (char_length(card_id) between 3 and 200),
  lang          text,
  kind          text        check (kind in ('vocab', 'grammar', 'fix')),
  level         text        check (level is null or level in ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  theme         text,
  box           smallint    not null default 0 check (box between 0 and 5),
  ease          real        not null default 2.5 check (ease between 1.3 and 4),
  interval_days integer     not null default 0 check (interval_days between 0 and 365),
  due_ms        bigint      not null default 0,
  reps          integer     not null default 0 check (reps >= 0),
  lapses        integer     not null default 0 check (lapses >= 0),
  correct       integer     not null default 0 check (correct >= 0),
  wrong         integer     not null default 0 check (wrong >= 0),
  seen          integer     not null default 0 check (seen >= 0),
  last_ms       bigint      not null default 0,
  starred       boolean     not null default false,
  updated_ms    bigint      not null default 0,   -- client clock, decides which device wins
  synced_at     timestamptz not null default clock_timestamp(),  -- server clock, the pull cursor
  primary key (user_id, card_id)
);

create index if not exists study_card_state_pull_idx on public.study_card_state (user_id, synced_at);
create index if not exists study_card_state_due_idx  on public.study_card_state (user_id, lang, due_ms) where seen > 0;

create table if not exists public.study_records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  key        text        not null check (char_length(key) between 1 and 200),
  value      jsonb       not null,
  updated_ms bigint      not null default 0,
  synced_at  timestamptz not null default clock_timestamp(),
  primary key (user_id, key)
);

create index if not exists study_records_pull_idx on public.study_records (user_id, synced_at);

create table if not exists public.study_sessions (
  id          uuid        primary key,                     -- generated on the device, so retries are idempotent
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  mode        text        not null check (mode in ('flashcards', 'learn', 'test', 'match', 'write', 'review')),
  lang        text,
  started_at  timestamptz not null,
  duration_ms integer     not null default 0 check (duration_ms >= 0),
  total       integer     not null default 0 check (total >= 0),
  correct     integer     not null default 0 check (correct >= 0),
  meta        jsonb       not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists study_sessions_user_idx on public.study_sessions (user_id, started_at desc);

-- Last write wins, decided by the device clock stored in updated_ms.
-- An older write (a device that was offline) is silently ignored; a newer one is accepted
-- and the server stamps synced_at so every other device can pull it.
create or replace function public.study_keep_newest()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.updated_ms < old.updated_ms then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists study_card_state_keep_newest on public.study_card_state;
create trigger study_card_state_keep_newest
  before insert or update on public.study_card_state
  for each row execute function public.study_keep_newest();

drop trigger if exists study_records_keep_newest on public.study_records;
create trigger study_records_keep_newest
  before insert or update on public.study_records
  for each row execute function public.study_keep_newest();

-- Row level security: own rows only. `(select auth.uid())` is evaluated once per statement.
alter table public.study_card_state enable row level security;
alter table public.study_records    enable row level security;
alter table public.study_sessions   enable row level security;

drop policy if exists study_card_state_own on public.study_card_state;
create policy study_card_state_own on public.study_card_state
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists study_records_own on public.study_records;
create policy study_records_own on public.study_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists study_sessions_own on public.study_sessions;
create policy study_sessions_own on public.study_sessions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Anonymous visitors (the free tier) get nothing from the database.
revoke all on public.study_card_state, public.study_records, public.study_sessions from anon;
grant select, insert, update, delete on public.study_card_state, public.study_records, public.study_sessions to authenticated;
