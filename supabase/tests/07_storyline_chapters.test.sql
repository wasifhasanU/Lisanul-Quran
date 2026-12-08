-- The storyline: Hudhud's journey, a chapter at a time.
--
-- The same rule as the rest of the library, checked again here because it is
-- the rule that matters most (CLAUDE.md rule 2): a learner — logged out or
-- signed in — reads published chapters and nothing else. Then the shape of
-- the shelf itself: one chapter per place, exactly one ending, and nothing
-- empty published.
--
-- Fixture note: no Quranic text appears in this file, and no part of Hudhud's
-- story is written here. The titles and bodies below are plainly test strings.

begin;
create extension if not exists pgtap with schema extensions;

select plan(25);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'ch-learner@test.local'),
  ('00000000-0000-0000-0000-0000000000d2', 'ch-editor@test.local'),
  ('00000000-0000-0000-0000-0000000000d3', 'ch-reviewer@test.local');

update public.profiles set role = 'editor'   where id = '00000000-0000-0000-0000-0000000000d2';
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000000d3';

-- A place to hang a chapter on, so the test does not depend on the seed.
insert into public.regions (key, number, name_en, name_bn)
values ('test-place', 9001, 'Test place', 'পরীক্ষার জায়গা')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- The shelf is built empty
-- ---------------------------------------------------------------------------

select ok(
  (select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'chapters'),
  'row level security is on for the chapters'
);

select is(
  (select count(*)::int from public.chapters),
  0,
  'not one line of Hudhud’s story is written by a migration'
);

-- ===========================================================================
-- An editor opens a chapter, blank
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';

insert into public.chapters (id, slug, number, region)
values ('00000000-0000-0000-0000-0000000000c1', 'test-chapter', 1, 'test-place');

select is(
  (select status from public.chapters where slug = 'test-chapter')::text,
  'draft',
  'a chapter an editor opens starts as a draft'
);

select is(
  (select btrim(title_en || title_bn || body_en || body_bn) from public.chapters
    where slug = 'test-chapter'),
  '',
  'and starts genuinely empty: nothing is invented to get it created'
);

select is(
  (select created_by from public.chapters where slug = 'test-chapter'),
  '00000000-0000-0000-0000-0000000000d2'::uuid,
  'it is recorded as theirs'
);

select throws_ok(
  $$insert into public.chapters (slug, number, status, published_at)
    values ('smuggled', 99, 'published', now())$$,
  '42501',
  null,
  'an editor cannot write a chapter straight into the app'
);

update public.chapters
  set title_en = 'Test chapter', body_en = 'A scene.' where slug = 'test-chapter';

select lives_ok(
  $$update public.chapters set status = 'ready_for_review' where slug = 'test-chapter'$$,
  'but may hand it on to be reviewed'
);

-- ===========================================================================
-- A reviewer publishes it, and sending it back still has to say why
-- ===========================================================================

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d3","role":"authenticated"}';

select throws_ok(
  $$update public.chapters set status = 'draft' where slug = 'test-chapter'$$,
  '42501',
  null,
  'sending a chapter back to its author has to say why'
);

insert into public.content_comments (kind, target_id, author_id, body)
values (
  'chapters', '00000000-0000-0000-0000-0000000000c1',
  '00000000-0000-0000-0000-0000000000d3', 'Say where this scene comes from.'
);

select lives_ok(
  $$update public.chapters set status = 'draft' where slug = 'test-chapter'$$,
  'with a note on it, it goes back — the comments table knows chapters too'
);

select lives_ok(
  $$update public.chapters set status = 'ready_for_review' where slug = 'test-chapter'$$,
  'and comes forward again'
);

select lives_ok(
  $$update public.chapters set status = 'published' where slug = 'test-chapter'$$,
  'a reviewer publishes it'
);

select is(
  (select reviewed_by from public.chapters where slug = 'test-chapter'),
  '00000000-0000-0000-0000-0000000000d3'::uuid,
  'and is recorded as the one who checked it'
);

select ok(
  (select published_at is not null from public.chapters where slug = 'test-chapter'),
  'a published chapter carries the time it was published'
);

-- ---------------------------------------------------------------------------
-- Nothing empty reaches a learner
-- ---------------------------------------------------------------------------

insert into public.chapters (id, slug, number)
values ('00000000-0000-0000-0000-0000000000c2', 'blank-chapter', 2);

select lives_ok(
  $$update public.chapters set status = 'ready_for_review' where slug = 'blank-chapter'$$,
  'an empty chapter may sit in review'
);

select throws_ok(
  $$update public.chapters set status = 'published' where slug = 'blank-chapter'$$,
  '23514',
  null,
  'but an empty chapter cannot be published'
);

-- ---------------------------------------------------------------------------
-- The shape of the shelf
-- ---------------------------------------------------------------------------

select throws_ok(
  $$insert into public.chapters (slug, number, region)
    values ('second-at-the-place', 3, 'test-place')$$,
  '23505',
  null,
  'a place opens one chapter, not two'
);

update public.chapters set is_ending = true where slug = 'blank-chapter';

select throws_ok(
  $$insert into public.chapters (slug, number, is_ending)
    values ('another-ending', 4, true)$$,
  '23505',
  null,
  'and there is one ending, not several'
);

-- The order is unique, but the check waits for the end of the transaction so
-- that two chapters can swap places in one statement. Asking for it now is
-- what lets a test see it at all.
set constraints public.chapters_number_unique immediate;

select throws_ok(
  $$insert into public.chapters (slug, number) values ('same-place-in-order', 1)$$,
  '23505',
  null,
  'two chapters cannot share a place in the order'
);

set constraints public.chapters_number_unique deferred;

-- ===========================================================================
-- What a learner can see
-- ===========================================================================

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';

select is(
  (select count(*)::int from public.chapters),
  1,
  'a signed-in learner sees the published chapter and nothing else'
);

select is(
  (select slug from public.chapters),
  'test-chapter',
  'and it is the one that was published'
);

select is(
  (select count(*)::int from public.chapters where status <> 'published'),
  0,
  'a draft chapter is invisible to them, however they ask for it'
);

-- A row a learner may not write to is simply not theirs: the policy matches
-- nothing, the update passes over it, and the chapter is unchanged.
update public.chapters set title_en = 'Mine now' where slug = 'test-chapter';

select is(
  (select title_en from public.chapters where slug = 'test-chapter'),
  'Test chapter',
  'and a learner cannot write Hudhud’s story'
);

-- ===========================================================================
-- Logged out: the same answer
-- ===========================================================================

set local role anon;
set local request.jwt.claims = '';

select is(
  (select count(*)::int from public.chapters),
  1,
  'a logged-out visitor sees the published chapter only'
);

select is(
  (select count(*)::int from public.chapters where status = 'draft'),
  0,
  'and no drafts at all'
);

select throws_ok(
  $$insert into public.chapters (slug, number) values ('anon-chapter', 5)$$,
  '42501',
  null,
  'and cannot add one'
);

select * from finish();
rollback;
