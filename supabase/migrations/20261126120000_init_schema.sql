-- Lisanul Quran — initial schema.
--
-- Content rules this schema has to support (see CLAUDE.md):
--   * words move draft -> in_review -> approved -> published
--   * only published words are ever visible to learners (enforced in the RLS
--     migration that follows this one)
--   * every change to a word is recorded in word_history automatically
--   * every field of a word can say which source it came from (words.sources)

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.user_role as enum ('learner', 'editor', 'reviewer', 'admin');
create type public.word_status as enum ('draft', 'in_review', 'approved', 'published');
create type public.word_type as enum ('noun', 'verb', 'particle', 'pronoun', 'other');
create type public.level_kind as enum ('foundation', 'core', 'group');

-- ---------------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles — one row per auth user
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  role public.user_role not null default 'learner',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Application profile for an auth user. role drives every write permission in the portal.';

create index profiles_role_idx on public.profiles (role);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- A profile is created automatically for every new auth user, always as a
-- learner. Role changes are an explicit admin action.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    'learner'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Nobody promotes themselves: only an admin may change a role.
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role then
    -- No end user in the request (a migration, the seed, psql, the service
    -- role): this is an operator acting directly on the database, allow it.
    if auth.uid() is null then
      return new;
    end if;

    if coalesce(
      (select p.role from public.profiles p where p.id = auth.uid()),
      'learner'
    ) <> 'admin' then
      raise exception 'Only an admin may change a profile role (attempted % -> %)',
        old.role, new.role
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_role_change
  before update on public.profiles
  for each row execute function public.guard_profile_role_change();

-- ---------------------------------------------------------------------------
-- levels / units — the course structure
-- ---------------------------------------------------------------------------

create table public.levels (
  id uuid primary key default gen_random_uuid(),
  number integer not null unique,
  name_bn text not null,
  name_en text not null,
  kind public.level_kind not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index levels_sort_order_idx on public.levels (sort_order, number);

create trigger levels_set_updated_at
  before update on public.levels
  for each row execute function public.set_updated_at();

create table public.units (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references public.levels (id) on delete cascade,
  number integer not null,
  title_bn text not null,
  title_en text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (level_id, number)
);

create index units_level_id_idx on public.units (level_id, sort_order, number);

create trigger units_set_updated_at
  before update on public.units
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- words
-- ---------------------------------------------------------------------------

create table public.words (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  sort_order integer not null default 0,

  -- Arabic with full harakat, exactly as an expert entered it. Never
  -- normalised, stripped or "corrected" (CLAUDE.md rules 1 and 3).
  arabic text not null check (length(btrim(arabic)) > 0),
  root text,
  word_type public.word_type not null default 'other',

  meaning_bn text,
  meaning_en text,
  translit_bn text,
  translit_en text,

  -- Paths inside the `audio` storage bucket, not full URLs.
  audio_normal_path text,
  audio_slow_path text,

  -- How often the word occurs in the Quran. Comes from a listed source only.
  quran_count integer check (quran_count is null or quran_count >= 0),
  expert_note text,

  status public.word_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Which source each field came from, keyed by column name, e.g.
  -- {"meaning_bn": "Ustadh X, 2024-05-02", "quran_count": "Quran Corpus"}.
  sources jsonb not null default '{}'::jsonb,

  constraint words_sources_is_object check (jsonb_typeof(sources) = 'object'),
  -- A published word must carry its publication time, and only a published
  -- word may have one.
  constraint words_published_at_matches_status check (
    (status = 'published' and published_at is not null)
    or (status <> 'published' and published_at is null)
  )
);

comment on column public.words.sources is
  'Per-field provenance, keyed by column name. Content never comes from anywhere but experts or listed sources.';

create index words_unit_id_idx on public.words (unit_id, sort_order);
create index words_status_idx on public.words (status);
-- The learner app's only read path.
create index words_published_idx on public.words (unit_id, sort_order) where status = 'published';
create index words_created_by_idx on public.words (created_by);

create trigger words_set_updated_at
  before update on public.words
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- word_examples — ayah examples for a word
-- ---------------------------------------------------------------------------

create table public.word_examples (
  id uuid primary key default gen_random_uuid(),
  word_id uuid not null references public.words (id) on delete cascade,
  surah integer not null check (surah between 1 and 114),
  ayah integer not null check (ayah >= 1),
  word_position integer check (word_position is null or word_position >= 1),
  arabic_text text not null check (length(btrim(arabic_text)) > 0),
  translation_bn text,
  translation_en text,
  -- Which translation was used, e.g. a named translator or edition.
  translation_source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index word_examples_word_id_idx on public.word_examples (word_id);
create index word_examples_location_idx on public.word_examples (surah, ayah);

create trigger word_examples_set_updated_at
  before update on public.word_examples
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- review_comments — reviewer feedback on a word
-- ---------------------------------------------------------------------------

create table public.review_comments (
  id uuid primary key default gen_random_uuid(),
  word_id uuid not null references public.words (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (length(btrim(body)) > 0),
  created_at timestamptz not null default now()
);

create index review_comments_word_id_idx on public.review_comments (word_id, created_at desc);
create index review_comments_author_id_idx on public.review_comments (author_id);

-- ---------------------------------------------------------------------------
-- word_history — automatic audit trail of every word update
-- ---------------------------------------------------------------------------

create table public.word_history (
  id uuid primary key default gen_random_uuid(),
  word_id uuid not null references public.words (id) on delete cascade,
  changed_by uuid references public.profiles (id) on delete set null,
  -- clock_timestamp(), not now(): now() is the transaction's start time, so
  -- two updates in one transaction would be indistinguishable in the trail.
  changed_at timestamptz not null default clock_timestamp(),
  old_row jsonb,
  new_row jsonb
);

create index word_history_word_id_idx on public.word_history (word_id, changed_at desc);

-- security definer so the audit row is always written, whatever the actor's
-- own permissions are, and so nobody can suppress their own trail.
create or replace function public.record_word_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Nothing actually changed (e.g. a no-op save): don't add noise.
  if to_jsonb(new) = to_jsonb(old) then
    return new;
  end if;

  insert into public.word_history (word_id, changed_by, changed_at, old_row, new_row)
  values (new.id, auth.uid(), clock_timestamp(), to_jsonb(old), to_jsonb(new));

  return new;
end;
$$;

-- Fires on every update, as required. Extend to INSERT/DELETE here if a full
-- lifecycle trail is ever needed — old_row/new_row are already nullable.
create trigger words_record_history
  after update on public.words
  for each row execute function public.record_word_history();

-- ---------------------------------------------------------------------------
-- user_progress / user_stats — per-learner data
-- ---------------------------------------------------------------------------

create table public.user_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  word_id uuid not null references public.words (id) on delete cascade,
  strength smallint not null default 0 check (strength between 0 and 8),
  due_at timestamptz,
  last_seen_at timestamptz,
  correct_count integer not null default 0 check (correct_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, word_id)
);

create index user_progress_due_idx on public.user_progress (user_id, due_at);

create trigger user_progress_set_updated_at
  before update on public.user_progress
  for each row execute function public.set_updated_at();

create table public.user_stats (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  streak_freezes integer not null default 0 check (streak_freezes >= 0),
  daily_goal_minutes integer not null default 10 check (daily_goal_minutes > 0),
  last_active_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_stats_set_updated_at
  before update on public.user_stats
  for each row execute function public.set_updated_at();
