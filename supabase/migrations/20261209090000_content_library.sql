-- ---------------------------------------------------------------------------
-- The content library: stories, feelings cards and heroes
--
-- Three kinds of writing that are not words, and one workflow for all of them:
-- `draft -> ready_for_review -> published`. The learner app reads published
-- rows and nothing else, enforced here rather than in the client (CLAUDE.md
-- rule 2).
--
-- Nothing in this migration writes content. The tables are created empty and
-- stay empty until an expert fills them in the portal; the only rows seeded
-- are the feelings themselves — the seven words a learner taps on the jar,
-- which are ordinary interface labels, not Quranic content (CLAUDE.md rule 1).
--
-- Every row carries `sources`, per field, in the same shape words use:
-- an ayah says surah:ayah and keeps the Arabic exactly as Tanzil has it, a
-- hadith names its collection, number and grading, and a story from the seerah
-- names the book or the scholar it came from (spec 4).
-- ---------------------------------------------------------------------------

create type public.content_status as enum ('draft', 'ready_for_review', 'published');

comment on type public.content_status is
  'The review flow for everything that is not a word. The learner app sees published only.';

-- Which behaviour a hero is remembered for. The roster is large and open; the
-- traits are the few buckets a trigger can be matched against, so that a name
-- rarely repeats (spec 3.6).
create type public.hero_trait as enum (
  'consistency',
  'patience',
  'generosity',
  'returning',
  'learning'
);

-- ---------------------------------------------------------------------------
-- Who may do what
--
-- The same shape as words, one stage shorter. An editor works on drafts and
-- may hand one on; a reviewer — an alem — is the final safety check and is the
-- one who publishes; an admin may do anything.
-- ---------------------------------------------------------------------------

create or replace function public.can_write_content(p_status public.content_status)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.current_user_role()
    when 'admin' then true
    when 'reviewer' then true
    when 'editor' then p_status = 'draft'
    else false
  end;
$$;

comment on function public.can_write_content(public.content_status) is
  'May the caller edit a content row sitting in this status? Mirrors canEditContent() in packages/shared.';

create or replace function public.can_leave_content_status(p_status public.content_status)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.current_user_role()
    when 'admin' then true
    when 'reviewer' then true
    when 'editor' then p_status in ('draft', 'ready_for_review')
    else false
  end;
$$;

-- ---------------------------------------------------------------------------
-- The status trigger, shared by all three tables
--
-- RLS decides who may touch a row; it cannot see what the status was. This
-- can, so an allowed actor still cannot jump a draft straight to published.
-- Sending work back to draft must say why, exactly as it must for a word.
-- ---------------------------------------------------------------------------

create or replace function public.enforce_content_status_transition()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.user_role;
  v_allowed boolean;
begin
  -- No end user in the request (a migration, the seed, the service role):
  -- keep the bookkeeping straight and leave the rest alone.
  if auth.uid() is null then
    if new.status = 'published' and new.published_at is null then
      new.published_at := now();
    elsif new.status <> 'published' then
      new.published_at := null;
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    v_role := public.current_user_role();

    v_allowed := case
      when v_role = 'editor' then
        old.status = 'draft' and new.status = 'ready_for_review'
      when v_role in ('reviewer', 'admin') then
        (old.status, new.status) in (
          ('draft', 'ready_for_review'),
          ('ready_for_review', 'published'),
          ('ready_for_review', 'draft'),
          ('published', 'draft'),
          ('published', 'ready_for_review')
        )
      else false
    end;

    if not v_allowed then
      raise exception
        'Role % may not move content from % to %', coalesce(v_role::text, 'anonymous'),
        old.status, new.status
        using errcode = '42501';
    end if;

    -- Sending work back must say why: a comment from this reviewer on this
    -- row is required before it goes back to the person who wrote it.
    if new.status = 'draft' and old.status <> 'draft' then
      if not exists (
        select 1 from public.content_comments c
        where c.kind = tg_table_name and c.target_id = new.id and c.author_id = auth.uid()
      ) then
        raise exception
          'Add a review comment before sending content back to draft'
          using errcode = '42501';
      end if;
    end if;

    if new.status = 'published' then
      new.reviewed_by := auth.uid();
      new.published_at := coalesce(new.published_at, now());
    else
      new.published_at := null;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.set_content_created_by()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- stories — the Stories Library (spec 3.4)
--
-- Two or three minutes each, read or listened to, and unlocked by reaching a
-- place on the journey. `body_*` is the story in the learner's language; the
-- ayahs it quotes live in story_ayahs, so the words a learner already knows
-- can be lit inside them.
-- ---------------------------------------------------------------------------

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(btrim(slug)) > 0),

  title_en text not null default '',
  title_bn text not null default '',
  -- One line, for the shelf.
  blurb_en text not null default '',
  blurb_bn text not null default '',
  -- The story itself. Paragraphs are separated by a blank line.
  body_en text not null default '',
  body_bn text not null default '',

  -- How long it takes to read, in minutes. Short, by design.
  minutes integer check (minutes is null or minutes between 1 and 15),

  -- The place that unlocks it. Null means it is open from the start.
  region text references public.regions (key) on update cascade on delete set null,
  sort_order integer not null default 0,

  -- Paths inside the storage buckets, not full URLs.
  narration_path text,
  illustration_path text,

  status public.content_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  sources jsonb not null default '{}'::jsonb,

  constraint stories_sources_is_object check (jsonb_typeof(sources) = 'object'),
  constraint stories_published_at_matches_status check (
    (status = 'published' and published_at is not null)
    or (status <> 'published' and published_at is null)
  )
);

comment on table public.stories is
  'Stories from the Quran, the seerah and Islamic history. Every row names its source; weak or unsourced stories do not belong here.';

create index stories_region_idx on public.stories (region, sort_order);
create index stories_status_idx on public.stories (status);
create index stories_published_idx on public.stories (sort_order) where status = 'published';

create trigger stories_set_updated_at
  before update on public.stories
  for each row execute function public.set_updated_at();

create trigger stories_set_created_by
  before insert on public.stories
  for each row execute function public.set_content_created_by();

create trigger stories_enforce_status_transition
  before update on public.stories
  for each row execute function public.enforce_content_status_transition();

-- The ayahs a story quotes. Arabic exactly as Tanzil has it, never edited.
create table public.story_ayahs (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null references public.stories (id) on delete cascade,
  surah integer not null check (surah between 1 and 114),
  ayah integer not null check (ayah >= 1),
  arabic_text text not null check (length(btrim(arabic_text)) > 0),
  translation_en text,
  translation_bn text,
  translation_source text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index story_ayahs_story_id_idx on public.story_ayahs (story_id, sort_order);

create trigger story_ayahs_set_updated_at
  before update on public.story_ayahs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- feelings — what a learner can tap on the jar (spec 3.5)
--
-- The feelings themselves are interface labels and are seeded below. The cards
-- behind them are content and are not.
-- ---------------------------------------------------------------------------

create table public.feelings (
  key text primary key check (length(btrim(key)) > 0),
  label_en text not null check (length(btrim(label_en)) > 0),
  label_bn text not null check (length(btrim(label_bn)) > 0),
  -- A heavy feeling: the card gently suggests talking to a parent or someone
  -- they trust. Comfort, not therapy.
  heavy boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger feelings_set_updated_at
  before update on public.feelings
  for each row execute function public.set_updated_at();

insert into public.feelings (key, label_en, label_bn, heavy, sort_order) values
  ('sad',       'Sad',       'মন খারাপ',   true,  1),
  ('anxious',   'Anxious',   'দুশ্চিন্তায়', true,  2),
  ('lonely',    'Lonely',    'একা',        true,  3),
  ('angry',     'Angry',     'রাগ',        true,  4),
  ('scared',    'Scared',    'ভয় পাচ্ছি',   true,  5),
  ('grateful',  'Grateful',  'কৃতজ্ঞ',      false, 6),
  ('happy',     'Happy',     'খুশি',        false, 7);

-- The card a feeling opens: an ayah, what it teaches, and something positive.
create table public.feeling_cards (
  id uuid primary key default gen_random_uuid(),
  feeling text not null references public.feelings (key) on update cascade on delete cascade,

  surah integer not null check (surah between 1 and 114),
  ayah integer not null check (ayah >= 1),
  -- From Tanzil, with its full harakat. Never normalised (CLAUDE.md rule 3).
  arabic_text text not null check (length(btrim(arabic_text)) > 0),
  translation_en text not null default '',
  translation_bn text not null default '',
  translation_source text,

  -- The short lesson, and the positive note it ends on.
  lesson_en text not null default '',
  lesson_bn text not null default '',
  comfort_en text not null default '',
  comfort_bn text not null default '',

  sort_order integer not null default 0,

  status public.content_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  sources jsonb not null default '{}'::jsonb,

  constraint feeling_cards_sources_is_object check (jsonb_typeof(sources) = 'object'),
  constraint feeling_cards_published_at_matches_status check (
    (status = 'published' and published_at is not null)
    or (status <> 'published' and published_at is null)
  )
);

create index feeling_cards_feeling_idx on public.feeling_cards (feeling, sort_order);
create index feeling_cards_status_idx on public.feeling_cards (status);

create trigger feeling_cards_set_updated_at
  before update on public.feeling_cards
  for each row execute function public.set_updated_at();

create trigger feeling_cards_set_created_by
  before insert on public.feeling_cards
  for each row execute function public.set_content_created_by();

create trigger feeling_cards_enforce_status_transition
  before update on public.feeling_cards
  for each row execute function public.enforce_content_status_transition();

-- ---------------------------------------------------------------------------
-- heroes — "You remind me of…" (spec 3.6)
--
-- People from all of Islamic history, each remembered for something a learner
-- has just done. No faces anywhere in this app (spec 5): a hero has a name,
-- a line and a short story, and the art is a scene or a place.
-- ---------------------------------------------------------------------------

create table public.heroes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(btrim(slug)) > 0),

  name_en text not null default '',
  name_bn text not null default '',
  -- When they lived, in words: "a companion of the Prophet", "a scholar of
  -- Bukhara". Written by an expert, like everything else here.
  era_en text not null default '',
  era_bn text not null default '',

  trait public.hero_trait not null,
  -- The line Hudhud says: "Your consistency reminds me of ___ during ___".
  because_en text not null default '',
  because_bn text not null default '',
  -- The story behind it, one or two minutes.
  body_en text not null default '',
  body_bn text not null default '',

  narration_path text,
  illustration_path text,
  sort_order integer not null default 0,

  status public.content_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  sources jsonb not null default '{}'::jsonb,

  constraint heroes_sources_is_object check (jsonb_typeof(sources) = 'object'),
  constraint heroes_published_at_matches_status check (
    (status = 'published' and published_at is not null)
    or (status <> 'published' and published_at is null)
  )
);

comment on table public.heroes is
  'People a learner is told they remind Hudhud of. Sourced like everything else: a named book, scholar or sahih narration.';

create index heroes_trait_idx on public.heroes (trait, sort_order);
create index heroes_status_idx on public.heroes (status);

create trigger heroes_set_updated_at
  before update on public.heroes
  for each row execute function public.set_updated_at();

create trigger heroes_set_created_by
  before insert on public.heroes
  for each row execute function public.set_content_created_by();

create trigger heroes_enforce_status_transition
  before update on public.heroes
  for each row execute function public.enforce_content_status_transition();

-- ---------------------------------------------------------------------------
-- content_comments — the review conversation, portal only
--
-- One table for all three kinds. `kind` is the table name the comment is
-- about, which is also what the status trigger looks for when work is sent
-- back to draft. Learners never see any of this.
-- ---------------------------------------------------------------------------

create table public.content_comments (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('stories', 'feeling_cards', 'heroes')),
  target_id uuid not null,
  author_id uuid references public.profiles (id) on delete set null,
  body text not null check (length(btrim(body)) > 0),
  created_at timestamptz not null default now()
);

create index content_comments_target_idx on public.content_comments (kind, target_id, created_at desc);
create index content_comments_author_idx on public.content_comments (author_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- Published is the only thing a learner can read, on every table here. Staff
-- read every status; nobody else does. Deleting is an admin's job, except for
-- a draft somebody wrote themselves.
-- ---------------------------------------------------------------------------

alter table public.stories          enable row level security;
alter table public.story_ayahs      enable row level security;
alter table public.feelings         enable row level security;
alter table public.feeling_cards    enable row level security;
alter table public.heroes           enable row level security;
alter table public.content_comments enable row level security;

revoke all on public.stories, public.story_ayahs, public.feelings,
  public.feeling_cards, public.heroes, public.content_comments
  from anon, authenticated;

grant select on public.stories, public.story_ayahs, public.feelings, public.feeling_cards,
  public.heroes to anon, authenticated;
grant insert, update, delete on public.stories, public.story_ayahs, public.feeling_cards,
  public.heroes to authenticated;
grant insert, update, delete on public.feelings to authenticated;
grant select, insert on public.content_comments to authenticated;

-- Whether a story's children may be read or written: the same answer as the
-- story itself.
create or replace function public.story_is_published(p_story_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.stories s where s.id = p_story_id and s.status = 'published'
  );
$$;

create or replace function public.can_write_story_id(p_story_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.stories s
    where s.id = p_story_id and public.can_write_content(s.status)
  );
$$;

-- stories ---------------------------------------------------------------
create policy "stories: anon reads published only"
  on public.stories for select
  to anon
  using (status = 'published');

create policy "stories: published for all, every status for staff"
  on public.stories for select
  to authenticated
  using (status = 'published' or public.is_staff());

create policy "stories: staff create drafts"
  on public.stories for insert
  to authenticated
  with check (public.is_staff() and status = 'draft' and created_by = auth.uid());

create policy "stories: staff update within their stage"
  on public.stories for update
  to authenticated
  using (public.can_write_content(status))
  with check (public.can_leave_content_status(status));

create policy "stories: delete unpublished"
  on public.stories for delete
  to authenticated
  using (
    case public.current_user_role()
      when 'admin' then true
      when 'reviewer' then status <> 'published'
      when 'editor' then status = 'draft' and created_by = auth.uid()
      else false
    end
  );

-- story_ayahs -----------------------------------------------------------
create policy "story_ayahs: anon reads ayahs of published stories"
  on public.story_ayahs for select
  to anon
  using (public.story_is_published(story_id));

create policy "story_ayahs: published for all, every status for staff"
  on public.story_ayahs for select
  to authenticated
  using (public.story_is_published(story_id) or public.is_staff());

create policy "story_ayahs: staff write with their story"
  on public.story_ayahs for insert
  to authenticated
  with check (public.can_write_story_id(story_id));

create policy "story_ayahs: staff update with their story"
  on public.story_ayahs for update
  to authenticated
  using (public.can_write_story_id(story_id))
  with check (public.can_write_story_id(story_id));

create policy "story_ayahs: staff delete with their story"
  on public.story_ayahs for delete
  to authenticated
  using (public.can_write_story_id(story_id));

-- feelings --------------------------------------------------------------
-- The jar is always open, so its labels are readable by everyone, signed in
-- or not. They are labels: there is no draft state to leak.
create policy "feelings: readable by everyone"
  on public.feelings for select
  to anon, authenticated
  using (true);

create policy "feelings: admin writes"
  on public.feelings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- feeling_cards ---------------------------------------------------------
create policy "feeling_cards: anon reads published only"
  on public.feeling_cards for select
  to anon
  using (status = 'published');

create policy "feeling_cards: published for all, every status for staff"
  on public.feeling_cards for select
  to authenticated
  using (status = 'published' or public.is_staff());

create policy "feeling_cards: staff create drafts"
  on public.feeling_cards for insert
  to authenticated
  with check (public.is_staff() and status = 'draft' and created_by = auth.uid());

create policy "feeling_cards: staff update within their stage"
  on public.feeling_cards for update
  to authenticated
  using (public.can_write_content(status))
  with check (public.can_leave_content_status(status));

create policy "feeling_cards: delete unpublished"
  on public.feeling_cards for delete
  to authenticated
  using (
    case public.current_user_role()
      when 'admin' then true
      when 'reviewer' then status <> 'published'
      when 'editor' then status = 'draft' and created_by = auth.uid()
      else false
    end
  );

-- heroes ----------------------------------------------------------------
create policy "heroes: anon reads published only"
  on public.heroes for select
  to anon
  using (status = 'published');

create policy "heroes: published for all, every status for staff"
  on public.heroes for select
  to authenticated
  using (status = 'published' or public.is_staff());

create policy "heroes: staff create drafts"
  on public.heroes for insert
  to authenticated
  with check (public.is_staff() and status = 'draft' and created_by = auth.uid());

create policy "heroes: staff update within their stage"
  on public.heroes for update
  to authenticated
  using (public.can_write_content(status))
  with check (public.can_leave_content_status(status));

create policy "heroes: delete unpublished"
  on public.heroes for delete
  to authenticated
  using (
    case public.current_user_role()
      when 'admin' then true
      when 'reviewer' then status <> 'published'
      when 'editor' then status = 'draft' and created_by = auth.uid()
      else false
    end
  );

-- content_comments ------------------------------------------------------
create policy "content_comments: staff read"
  on public.content_comments for select
  to authenticated
  using (public.is_staff());

create policy "content_comments: staff write as themselves"
  on public.content_comments for insert
  to authenticated
  with check (public.is_staff() and author_id = auth.uid());
