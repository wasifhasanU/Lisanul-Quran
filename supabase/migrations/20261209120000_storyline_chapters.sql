-- ---------------------------------------------------------------------------
-- The storyline: Hudhud's journey, a chapter at a time (spec 3.2)
--
-- The whole app is one journey, and the learner travels it with Hudhud. Each
-- place on the path opens the next chapter of his own story; the last chapter
-- — the ending — stays sealed until the whole journey is walked.
--
-- This migration builds the shelf and nothing else. Not a line of the story is
-- written here: a chapter is created empty in the portal, written by an
-- expert, reviewed and published, exactly as a story or a hero is (CLAUDE.md
-- rule 1). Until then the learner app shows a sealed chapter with no words in
-- it, which is the correct state and not an error.
--
-- One workflow, reused: `content_status`, `can_write_content`,
-- `can_leave_content_status` and `enforce_content_status_transition` all come
-- from the content library migration, so a chapter is reviewed the same way
-- everything else is, including having to say why when work goes back.
-- ---------------------------------------------------------------------------

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (length(btrim(slug)) > 0),

  -- Where this chapter comes in Hudhud's story, from 1. Two chapters may not
  -- share a place, but the check waits until the end of the transaction, so
  -- that reordering two of them in one statement is allowed.
  number integer not null check (number > 0),
  constraint chapters_number_unique unique (number) deferrable initially deferred,

  -- The place whose completion opens it. Null for a chapter that is open from
  -- the start — the opening scene, before the learner has been anywhere.
  region text references public.regions (key) on update cascade on delete set null,

  -- The ending. Sealed until the whole journey is finished, whatever region it
  -- is attached to, and there is only ever one.
  is_ending boolean not null default false,

  title_en text not null default '',
  title_bn text not null default '',
  -- The scene itself. Paragraphs are separated by a blank line.
  body_en text not null default '',
  body_bn text not null default '',

  -- Paths inside the storage buckets, not full URLs. Art and narration arrive
  -- later; a chapter reads perfectly well without either.
  scene_path text,
  narration_path text,

  status public.content_status not null default 'draft',
  created_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  sources jsonb not null default '{}'::jsonb,

  constraint chapters_sources_is_object check (jsonb_typeof(sources) = 'object'),
  constraint chapters_published_at_matches_status check (
    (status = 'published' and published_at is not null)
    or (status <> 'published' and published_at is null)
  ),

  -- Blank to start with, complete to publish: the same rule the rest of the
  -- library follows. A chapter nobody has written cannot reach a learner.
  constraint chapters_published_is_written check (
    status <> 'published'
    or (
      length(btrim(title_en || title_bn)) > 0
      and length(btrim(body_en || body_bn)) > 0
    )
  )
);

comment on table public.chapters is
  'Hudhud''s own story, one chapter per place on the journey. Written in the portal; the learner app reads published chapters only.';

comment on column public.chapters.region is
  'The place whose completion opens this chapter. Null means it is open from the start.';

comment on column public.chapters.is_ending is
  'The ending, sealed until the whole journey is walked. At most one row may set it.';

-- There is one ending, not several.
create unique index chapters_one_ending_idx on public.chapters (is_ending) where is_ending;

-- A place opens one chapter, not two.
create unique index chapters_one_per_region_idx on public.chapters (region)
  where region is not null;

create index chapters_status_idx on public.chapters (status);
create index chapters_published_idx on public.chapters (number) where status = 'published';

create trigger chapters_set_updated_at
  before update on public.chapters
  for each row execute function public.set_updated_at();

create trigger chapters_set_created_by
  before insert on public.chapters
  for each row execute function public.set_content_created_by();

create trigger chapters_enforce_status_transition
  before update on public.chapters
  for each row execute function public.enforce_content_status_transition();

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- The same as everything else in the library: published is all a learner can
-- read, signed in or not, and that is decided here rather than in the client
-- (CLAUDE.md rule 2).
--
-- Note what this does *not* do: the database does not know how far along the
-- path a learner is, because the app holds that on the device and works with
-- no network (rule 5). So a published chapter is readable, and whether it is
-- sealed is the app's business. Nothing is leaked by that — a chapter is
-- published only when an expert means every learner to have it, and the
-- sealing is a matter of pacing, not of secrecy. The ending is the one thing
-- worth keeping back, and the app keeps it back until the journey is done.
-- ---------------------------------------------------------------------------

alter table public.chapters enable row level security;

revoke all on public.chapters from anon, authenticated;
grant select on public.chapters to anon, authenticated;
grant insert, update, delete on public.chapters to authenticated;

create policy "chapters: anon reads published only"
  on public.chapters for select
  to anon
  using (status = 'published');

create policy "chapters: published for all, every status for staff"
  on public.chapters for select
  to authenticated
  using (status = 'published' or public.is_staff());

create policy "chapters: staff create drafts"
  on public.chapters for insert
  to authenticated
  with check (public.is_staff() and status = 'draft' and created_by = auth.uid());

create policy "chapters: staff update within their stage"
  on public.chapters for update
  to authenticated
  using (public.can_write_content(status))
  with check (public.can_leave_content_status(status));

create policy "chapters: delete unpublished"
  on public.chapters for delete
  to authenticated
  using (
    case public.current_user_role()
      when 'admin' then true
      when 'reviewer' then status <> 'published'
      when 'editor' then status = 'draft' and created_by = auth.uid()
      else false
    end
  );

-- A chapter is commented on the same way the rest of the library is. The
-- comments table keys on a table name, so this only widens what that name may
-- be; the note a reviewer leaves when sending work back is unchanged.
alter table public.content_comments
  drop constraint if exists content_comments_kind_check;

alter table public.content_comments
  add constraint content_comments_kind_check
  check (kind in ('stories', 'feeling_cards', 'heroes', 'chapters'));
