-- THE test: a logged-out visitor and a learner can never see a word that is
-- not published, nor anything else in the content pipeline.
--
-- Run with:  pnpm db:test     (supabase test db)
--
-- Fixture note: the Arabic below is the word "tajriba" (an experiment) used as
-- a test marker. No Quranic text, meaning or translation appears in this file —
-- that content only ever comes from experts or listed sources (CLAUDE.md rule 1).

begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

-- ---------------------------------------------------------------------------
-- Fixtures (created as the migration role, which bypasses RLS)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'learner@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'editor@test.local');

-- on_auth_user_created made both profiles as learners; promote the editor.
update public.profiles set role = 'editor'
  where id = '00000000-0000-0000-0000-0000000000a2';

insert into public.levels (id, number, name_bn, name_en, kind, sort_order)
values ('00000000-0000-0000-0000-0000000000b1', 900, 'পরীক্ষা', 'Test level', 'core', 900);

insert into public.units (id, level_id, number, title_bn, title_en, sort_order)
values (
  '00000000-0000-0000-0000-0000000000c1',
  '00000000-0000-0000-0000-0000000000b1',
  1, 'পরীক্ষা', 'Test unit', 1
);

-- One word in each status. Only the published one may ever be visible.
insert into public.words (id, unit_id, sort_order, arabic, word_type, status, published_at)
values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1',
   1, 'تَجْرِبَة', 'noun', 'draft', null),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1',
   2, 'تَجْرِبَة', 'noun', 'in_review', null),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c1',
   3, 'تَجْرِبَة', 'noun', 'approved', null),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c1',
   4, 'تَجْرِبَة', 'noun', 'published', now());

-- One example per word, so examples can be checked the same way.
insert into public.word_examples (word_id, surah, ayah, arabic_text, translation_en)
values
  ('00000000-0000-0000-0000-0000000000d1', 1, 1, 'تَجْرِبَة', 'TEST FIXTURE'),
  ('00000000-0000-0000-0000-0000000000d2', 1, 1, 'تَجْرِبَة', 'TEST FIXTURE'),
  ('00000000-0000-0000-0000-0000000000d3', 1, 1, 'تَجْرِبَة', 'TEST FIXTURE'),
  ('00000000-0000-0000-0000-0000000000d4', 1, 1, 'تَجْرِبَة', 'TEST FIXTURE');

insert into public.review_comments (word_id, author_id, body)
values (
  '00000000-0000-0000-0000-0000000000d1',
  '00000000-0000-0000-0000-0000000000a2',
  'TEST FIXTURE comment'
);

-- ===========================================================================
-- A logged-out visitor (role anon, no JWT)
-- ===========================================================================

set local role anon;
set local request.jwt.claims = '';

select is(
  (select count(*) from public.words)::int, 1,
  'anon sees exactly one word: the published one'
);

select is(
  (select count(*) from public.words where status <> 'published')::int, 0,
  'anon sees no word in any status other than published'
);

select is(
  (select count(*) from public.words where id = '00000000-0000-0000-0000-0000000000d1')::int, 0,
  'anon cannot see a draft word by its id'
);

select is(
  (select count(*) from public.words where id = '00000000-0000-0000-0000-0000000000d2')::int, 0,
  'anon cannot see an in_review word by its id'
);

select is(
  (select count(*) from public.words where id = '00000000-0000-0000-0000-0000000000d3')::int, 0,
  'anon cannot see an approved word by its id'
);

select is(
  (select count(*) from public.words where id = '00000000-0000-0000-0000-0000000000d4')::int, 1,
  'anon can see the published word'
);

select is(
  (select count(*) from public.word_examples)::int, 1,
  'anon sees only the example of the published word'
);

-- Tables anon holds no grant on at all: the request is refused outright.
select throws_ok(
  'select * from public.review_comments',
  '42501',
  null,
  'anon cannot read review comments'
);

select throws_ok(
  'select * from public.word_history',
  '42501',
  null,
  'anon cannot read word history'
);

select throws_ok(
  'select * from public.profiles',
  '42501',
  null,
  'anon cannot read profiles'
);

select throws_ok(
  'select * from public.user_progress',
  '42501',
  null,
  'anon cannot read anyone''s progress'
);

select throws_ok(
  'select * from public.user_stats',
  '42501',
  null,
  'anon cannot read anyone''s stats'
);

select throws_ok(
  $$insert into public.words (unit_id, arabic, word_type)
    values ('00000000-0000-0000-0000-0000000000c1', 'تَجْرِبَة', 'noun')$$,
  '42501',
  null,
  'anon cannot create a word'
);

select throws_ok(
  $$update public.words set meaning_en = 'changed'$$,
  '42501',
  null,
  'anon cannot change a word'
);

reset role;

-- ===========================================================================
-- A signed-in learner
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select is(
  (select public.current_user_role())::text, 'learner',
  'the test user really is a learner'
);

select is(
  (select count(*) from public.words)::int, 1,
  'a learner sees exactly one word: the published one'
);

select is(
  (select count(*) from public.words where status <> 'published')::int, 0,
  'a learner sees no word in any status other than published'
);

select is(
  (select count(*) from public.words
    where id in (
      '00000000-0000-0000-0000-0000000000d1',
      '00000000-0000-0000-0000-0000000000d2',
      '00000000-0000-0000-0000-0000000000d3'
    ))::int,
  0,
  'a learner cannot reach a draft, in_review or approved word by id'
);

select is(
  (select count(*) from public.word_examples)::int, 1,
  'a learner sees only the example of the published word'
);

select is(
  (select count(*) from public.review_comments)::int, 0,
  'a learner sees no review comments'
);

select is(
  (select count(*) from public.word_history)::int, 0,
  'a learner sees no word history'
);

select is(
  (select count(*) from public.profiles)::int, 1,
  'a learner sees only their own profile'
);

select throws_ok(
  $$insert into public.words (unit_id, arabic, word_type)
    values ('00000000-0000-0000-0000-0000000000c1', 'تَجْرِبَة', 'noun')$$,
  '42501',
  null,
  'a learner cannot create a word'
);

-- Blocked by the USING clause, so this changes nothing rather than erroring.
update public.words set meaning_en = 'changed by a learner';

reset role;

select is(
  (select count(*) from public.words where meaning_en = 'changed by a learner')::int, 0,
  'a learner''s attempt to edit a word changed no rows'
);

select is(
  (select count(*) from public.word_history)::int, 0,
  'a learner''s blocked edit left no history, because nothing was updated'
);

-- A learner cannot promote themselves out of trouble either.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select throws_ok(
  $$update public.profiles set role = 'admin'
    where id = '00000000-0000-0000-0000-0000000000a1'$$,
  '42501',
  null,
  'a learner cannot make themselves an admin'
);

reset role;

select * from finish();
rollback;
