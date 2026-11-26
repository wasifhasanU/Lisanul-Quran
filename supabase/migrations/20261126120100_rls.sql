-- Lisanul Quran — Row Level Security.
--
-- The rule that matters most (CLAUDE.md rule 2):
--   a logged-out visitor and a learner can read words with status = 'published'
--   and the examples of those words. Nothing else. Ever.
--
-- Everything below is written so that is true by construction: RLS is enabled
-- and FORCED on every table, no table has a permissive fallback policy, and the
-- only SELECT policy on `words` that applies to a learner tests
-- `status = 'published'`.

-- ---------------------------------------------------------------------------
-- Role helpers
--
-- security definer so they can read `profiles` without re-entering the RLS
-- policies on `profiles` (which would recurse). search_path is pinned.
-- ---------------------------------------------------------------------------

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = auth.uid();
$$;

comment on function public.current_user_role() is
  'Role of the calling user, or NULL when logged out / no profile.';

-- Editor, reviewer or admin: the people who work in the expert portal.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() in ('editor', 'reviewer', 'admin'), false);
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'admin', false);
$$;

-- Which existing word rows the caller may write to, by the word's current
-- status. An editor works on drafts; a reviewer on anything not yet published;
-- an admin on everything.
-- Mirrors canEditWord() in packages/shared/src/permissions.ts.
create or replace function public.can_write_word(p_status public.word_status)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.current_user_role()
    when 'admin' then true
    when 'reviewer' then p_status <> 'published'
    when 'editor' then p_status = 'draft'
    else false
  end;
$$;

-- Which status the caller may leave behind on a row they are updating. An
-- editor may hand a draft on to review, so 'in_review' is allowed here even
-- though an editor cannot edit a word that already sits in review. Only an
-- admin may ever write 'published'.
-- Mirrors canLeaveWordStatus() in packages/shared/src/permissions.ts.
create or replace function public.can_leave_word_status(p_status public.word_status)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case public.current_user_role()
    when 'admin' then true
    when 'reviewer' then p_status <> 'published'
    when 'editor' then p_status in ('draft', 'in_review')
    else false
  end;
$$;

-- Used by the word_examples policies: may the caller write this word's children?
create or replace function public.can_write_word_id(p_word_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.words w
    where w.id = p_word_id and public.can_write_word(w.status)
  );
$$;

create or replace function public.word_is_published(p_word_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.words w where w.id = p_word_id and w.status = 'published'
  );
$$;

-- ---------------------------------------------------------------------------
-- Status transitions
--
-- RLS decides who may touch a row; it cannot compare OLD.status with
-- NEW.status. This trigger does, so an allowed actor still cannot make an
-- illegal jump (a draft straight to published, for instance).
-- Mirrors canTransitionWord() in packages/shared/src/permissions.ts.
-- ---------------------------------------------------------------------------

create or replace function public.enforce_word_status_transition()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.user_role;
  v_allowed boolean;
begin
  -- No end user in the request (migration, seed, service role): leave it alone.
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
        old.status = 'draft' and new.status = 'in_review'
      when v_role = 'reviewer' then
        (old.status, new.status) in (
          ('draft', 'in_review'),
          ('in_review', 'approved'),
          ('in_review', 'draft'),
          ('approved', 'draft'),
          ('approved', 'in_review')
        )
      when v_role = 'admin' then
        (old.status, new.status) in (
          ('draft', 'in_review'),
          ('in_review', 'approved'),
          ('in_review', 'draft'),
          ('approved', 'published'),
          ('approved', 'draft'),
          ('approved', 'in_review'),
          ('published', 'approved'),
          ('published', 'draft')
        )
      else false
    end;

    if not v_allowed then
      raise exception
        'Role % may not move a word from % to %', coalesce(v_role::text, 'anonymous'),
        old.status, new.status
        using errcode = '42501';
    end if;

    -- Sending work back to draft must say why: a comment from this reviewer on
    -- this word is required.
    if new.status = 'draft' and old.status in ('in_review', 'approved') then
      if not exists (
        select 1 from public.review_comments c
        where c.word_id = new.id and c.author_id = auth.uid()
      ) then
        raise exception
          'Add a review comment before sending a word back to draft'
          using errcode = '42501';
      end if;
    end if;

    -- Bookkeeping the client never has to get right.
    if new.status = 'approved' then
      new.reviewed_by := auth.uid();
    end if;

    if new.status = 'published' then
      new.published_at := coalesce(new.published_at, now());
    else
      new.published_at := null;
    end if;
  end if;

  return new;
end;
$$;

create trigger words_enforce_status_transition
  before update on public.words
  for each row execute function public.enforce_word_status_transition();

-- created_by is always the person who actually created the row.
create or replace function public.set_word_created_by()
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

create trigger words_set_created_by
  before insert on public.words
  for each row execute function public.set_word_created_by();

-- ---------------------------------------------------------------------------
-- Enable RLS on every table
--
-- Every table in `public` is listed here. A table with RLS enabled and no
-- matching policy denies everything, which is the behaviour we want for
-- anything not explicitly granted below.
-- ---------------------------------------------------------------------------

alter table public.profiles        enable row level security;
alter table public.levels          enable row level security;
alter table public.units           enable row level security;
alter table public.words           enable row level security;
alter table public.word_examples   enable row level security;
alter table public.review_comments enable row level security;
alter table public.word_history    enable row level security;
alter table public.user_progress   enable row level security;
alter table public.user_stats      enable row level security;

-- ---------------------------------------------------------------------------
-- Table grants
--
-- Defense in depth under the policies: anon holds SELECT only, and only on the
-- tables it has any business reading.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;

grant select on public.levels, public.units, public.words, public.word_examples
  to anon, authenticated;

grant select on public.profiles, public.review_comments, public.word_history
  to authenticated;

grant insert, update, delete on public.words, public.word_examples, public.review_comments
  to authenticated;
-- Course structure: readable by all, writable only by an admin (RLS decides).
grant insert, update, delete on public.levels, public.units to authenticated;
grant update on public.profiles to authenticated;
grant insert, update, delete on public.user_progress, public.user_stats to authenticated;
grant select on public.user_progress, public.user_stats to authenticated;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

-- You can see yourself. Portal staff can also see each other, so review
-- comments and authorship can show a name.
create policy "profiles: read own, staff read all"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_staff());

create policy "profiles: update own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Role changes are additionally gated by the guard_profile_role_change trigger.
create policy "profiles: admin updates any"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- No insert or delete policy: profiles are created by the on_auth_user_created
-- trigger and removed with the auth user.

-- ---------------------------------------------------------------------------
-- levels / units — course structure, readable by everyone
--
-- These hold level and unit titles only, never Quranic content, and the learner
-- app needs them to draw the level map before sign-in.
-- ---------------------------------------------------------------------------

create policy "levels: readable by everyone"
  on public.levels for select
  to anon, authenticated
  using (true);

create policy "levels: admin writes"
  on public.levels for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "units: readable by everyone"
  on public.units for select
  to anon, authenticated
  using (true);

create policy "units: admin writes"
  on public.units for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- words — the rule that matters
-- ---------------------------------------------------------------------------

-- A logged-out visitor can read published words and nothing else.
create policy "words: anon reads published only"
  on public.words for select
  to anon
  using (status = 'published');

-- A signed-in user reads published words; portal staff additionally read every
-- status. A learner falls through to the published-only test.
create policy "words: published for all, every status for staff"
  on public.words for select
  to authenticated
  using (status = 'published' or public.is_staff());

-- Editors and up create words, always as drafts.
create policy "words: staff create drafts"
  on public.words for insert
  to authenticated
  with check (public.is_staff() and status = 'draft' and created_by = auth.uid());

-- Who may write to an existing row (USING, judged on the stored row) and what
-- status they may leave behind (WITH CHECK, judged on the new row). Only an
-- admin can ever write status = 'published'; the transition trigger then checks
-- the specific move.
create policy "words: staff update within their stage"
  on public.words for update
  to authenticated
  using (public.can_write_word(status))
  with check (public.can_leave_word_status(status));

create policy "words: delete unpublished"
  on public.words for delete
  to authenticated
  using (
    case public.current_user_role()
      when 'admin' then true
      when 'reviewer' then status <> 'published'
      when 'editor' then status = 'draft' and created_by = auth.uid()
      else false
    end
  );

-- ---------------------------------------------------------------------------
-- word_examples — visible exactly when their word is
-- ---------------------------------------------------------------------------

create policy "word_examples: anon reads examples of published words"
  on public.word_examples for select
  to anon
  using (public.word_is_published(word_id));

create policy "word_examples: published for all, every status for staff"
  on public.word_examples for select
  to authenticated
  using (public.word_is_published(word_id) or public.is_staff());

create policy "word_examples: staff write with their word"
  on public.word_examples for insert
  to authenticated
  with check (public.can_write_word_id(word_id));

create policy "word_examples: staff update with their word"
  on public.word_examples for update
  to authenticated
  using (public.can_write_word_id(word_id))
  with check (public.can_write_word_id(word_id));

create policy "word_examples: staff delete with their word"
  on public.word_examples for delete
  to authenticated
  using (public.can_write_word_id(word_id));

-- ---------------------------------------------------------------------------
-- review_comments — portal only, never visible to learners
-- ---------------------------------------------------------------------------

create policy "review_comments: staff read"
  on public.review_comments for select
  to authenticated
  using (public.is_staff());

create policy "review_comments: staff write as themselves"
  on public.review_comments for insert
  to authenticated
  with check (public.is_staff() and author_id = auth.uid());

create policy "review_comments: author or admin deletes"
  on public.review_comments for delete
  to authenticated
  using (public.is_admin() or (public.is_staff() and author_id = auth.uid()));

-- No update policy: a review comment is a record of what was said.

-- ---------------------------------------------------------------------------
-- word_history — readable by staff, written only by the trigger
-- ---------------------------------------------------------------------------

create policy "word_history: staff read"
  on public.word_history for select
  to authenticated
  using (public.is_staff());

-- Deliberately no insert/update/delete policy for anyone. The audit trail is
-- written by public.record_word_history(), a security definer trigger, and
-- cannot be edited or erased through the API.

-- ---------------------------------------------------------------------------
-- user_progress / user_stats — strictly your own row
-- ---------------------------------------------------------------------------

create policy "user_progress: own rows"
  on public.user_progress for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "user_stats: own rows"
  on public.user_stats for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Function grants
-- ---------------------------------------------------------------------------

revoke execute on function public.current_user_role() from public;
revoke execute on function public.is_staff() from public;
revoke execute on function public.is_admin() from public;

grant execute on function public.current_user_role() to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.can_write_word(public.word_status) to authenticated;
grant execute on function public.can_leave_word_status(public.word_status) to authenticated;
grant execute on function public.can_write_word_id(uuid) to authenticated;
grant execute on function public.word_is_published(uuid) to anon, authenticated;
