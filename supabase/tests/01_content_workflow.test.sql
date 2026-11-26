-- The editorial workflow: who may move a word where, that only an admin can
-- publish, that a word cannot jump straight to published, that sending work
-- back to draft needs a comment, and that every update is recorded.
--
-- Fixture note: 'تَجْرِبَة' is a test marker, not Quranic content.

begin;
create extension if not exists pgtap with schema extensions;

select plan(29);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'learner@test.local'),
  ('00000000-0000-0000-0000-0000000000a2', 'editor@test.local'),
  ('00000000-0000-0000-0000-0000000000a3', 'reviewer@test.local'),
  ('00000000-0000-0000-0000-0000000000a4', 'admin@test.local'),
  ('00000000-0000-0000-0000-0000000000a5', 'learner2@test.local');

update public.profiles set role = 'editor'   where id = '00000000-0000-0000-0000-0000000000a2';
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000000a3';
update public.profiles set role = 'admin'    where id = '00000000-0000-0000-0000-0000000000a4';

insert into public.levels (id, number, name_bn, name_en, kind, sort_order)
values ('00000000-0000-0000-0000-0000000000b1', 901, 'পরীক্ষা', 'Test level', 'core', 901);

insert into public.units (id, level_id, number, title_bn, title_en, sort_order)
values (
  '00000000-0000-0000-0000-0000000000c1',
  '00000000-0000-0000-0000-0000000000b1',
  1, 'পরীক্ষা', 'Test unit', 1
);

-- ===========================================================================
-- Editor
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';

insert into public.words (id, unit_id, sort_order, arabic, word_type)
values (
  '00000000-0000-0000-0000-0000000000d1',
  '00000000-0000-0000-0000-0000000000c1',
  1, 'تَجْرِبَة', 'noun'
);

select is(
  (select status from public.words where id = '00000000-0000-0000-0000-0000000000d1')::text,
  'draft',
  'a word an editor creates starts as a draft'
);

select is(
  (select created_by from public.words where id = '00000000-0000-0000-0000-0000000000d1'),
  '00000000-0000-0000-0000-0000000000a2'::uuid,
  'created_by is set to the editor automatically'
);

-- An editor cannot smuggle a word in at a later status.
select throws_ok(
  $$insert into public.words (unit_id, arabic, word_type, status, published_at)
    values ('00000000-0000-0000-0000-0000000000c1', 'تَجْرِبَة', 'noun', 'published', now())$$,
  '42501',
  null,
  'an editor cannot create a word that is already published'
);

select throws_ok(
  $$insert into public.words (unit_id, arabic, word_type, status)
    values ('00000000-0000-0000-0000-0000000000c1', 'تَجْرِبَة', 'noun', 'approved')$$,
  '42501',
  null,
  'an editor cannot create a word that is already approved'
);

-- Editing own draft is fine.
update public.words set meaning_bn = 'TEST FIXTURE'
  where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select meaning_bn from public.words where id = '00000000-0000-0000-0000-0000000000d1'),
  'TEST FIXTURE',
  'an editor can edit a draft'
);

-- Draft -> in_review is the editor's one transition.
update public.words set status = 'in_review'
  where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select status from public.words where id = '00000000-0000-0000-0000-0000000000d1')::text,
  'in_review',
  'an editor can send a draft to review'
);

-- Now that it is in review it is out of the editor's hands: the USING clause
-- matches no row, so this silently changes nothing.
update public.words set meaning_bn = 'edited after review started'
  where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select meaning_bn from public.words where id = '00000000-0000-0000-0000-0000000000d1'),
  'TEST FIXTURE',
  'an editor cannot edit a word once it is in review'
);

update public.words set status = 'approved'
  where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select status from public.words where id = '00000000-0000-0000-0000-0000000000d1')::text,
  'in_review',
  'an editor cannot approve a word'
);

reset role;

-- ===========================================================================
-- Reviewer
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';

select is(
  (select count(*) from public.words)::int, 1,
  'a reviewer sees the unpublished word a learner cannot'
);

-- Sending work back to draft without saying why is refused.
select throws_ok(
  $$update public.words set status = 'draft'
    where id = '00000000-0000-0000-0000-0000000000d1'$$,
  '42501',
  null,
  'a reviewer cannot send a word back to draft without a comment'
);

-- With a comment it goes through.
insert into public.review_comments (word_id, author_id, body)
values (
  '00000000-0000-0000-0000-0000000000d1',
  '00000000-0000-0000-0000-0000000000a3',
  'TEST FIXTURE: needs a source for the meaning'
);

update public.words set status = 'draft'
  where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select status from public.words where id = '00000000-0000-0000-0000-0000000000d1')::text,
  'draft',
  'a reviewer can send a word back to draft once a comment exists'
);

-- Back up to review and on to approved.
update public.words set status = 'in_review'
  where id = '00000000-0000-0000-0000-0000000000d1';
update public.words set status = 'approved'
  where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select status from public.words where id = '00000000-0000-0000-0000-0000000000d1')::text,
  'approved',
  'a reviewer can approve a word that is in review'
);

select is(
  (select reviewed_by from public.words where id = '00000000-0000-0000-0000-0000000000d1'),
  '00000000-0000-0000-0000-0000000000a3'::uuid,
  'reviewed_by records who approved it'
);

-- The one thing a reviewer must never do.
select throws_ok(
  $$update public.words set status = 'published'
    where id = '00000000-0000-0000-0000-0000000000d1'$$,
  '42501',
  null,
  'a reviewer cannot publish a word'
);

select ok(
  (select published_at is null from public.words
    where id = '00000000-0000-0000-0000-0000000000d1'),
  'the word is still unpublished after the reviewer tried'
);

reset role;

-- ===========================================================================
-- Admin
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated"}';

update public.words set status = 'published'
  where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select status from public.words where id = '00000000-0000-0000-0000-0000000000d1')::text,
  'published',
  'an admin can publish an approved word'
);

select ok(
  (select published_at is not null from public.words
    where id = '00000000-0000-0000-0000-0000000000d1'),
  'published_at is filled in automatically on publish'
);

-- Even an admin cannot skip the pipeline.
insert into public.words (id, unit_id, sort_order, arabic, word_type)
values (
  '00000000-0000-0000-0000-0000000000d2',
  '00000000-0000-0000-0000-0000000000c1',
  2, 'تَجْرِبَة', 'noun'
);

select throws_ok(
  $$update public.words set status = 'published'
    where id = '00000000-0000-0000-0000-0000000000d2'$$,
  '42501',
  null,
  'not even an admin can publish a word straight from draft'
);

select throws_ok(
  $$update public.words set status = 'approved'
    where id = '00000000-0000-0000-0000-0000000000d2'$$,
  '42501',
  null,
  'not even an admin can approve a word straight from draft'
);

reset role;

-- ===========================================================================
-- word_history is filled automatically
-- ===========================================================================

select cmp_ok(
  (select count(*) from public.word_history
    where word_id = '00000000-0000-0000-0000-0000000000d1')::int,
  '>=',
  6,
  'every update to the word was recorded in word_history'
);

select is(
  (select new_row ->> 'status' from public.word_history
    where word_id = '00000000-0000-0000-0000-0000000000d1'
    order by changed_at desc limit 1),
  'published',
  'the newest history row holds the new value'
);

select is(
  (select changed_by from public.word_history
    where word_id = '00000000-0000-0000-0000-0000000000d1'
    order by changed_at desc limit 1),
  '00000000-0000-0000-0000-0000000000a4'::uuid,
  'history records who made the change'
);

-- The audit trail cannot be rewritten through the API, by anyone.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated"}';

select throws_ok(
  $$delete from public.word_history$$,
  '42501',
  null,
  'not even an admin can delete word history through the API'
);

reset role;

-- ===========================================================================
-- Learners own their progress and nobody else's
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

insert into public.user_progress (user_id, word_id, strength)
values (
  '00000000-0000-0000-0000-0000000000a1',
  '00000000-0000-0000-0000-0000000000d1',
  3
);

insert into public.user_stats (user_id, xp) values ('00000000-0000-0000-0000-0000000000a1', 50);

select throws_ok(
  $$insert into public.user_progress (user_id, word_id, strength)
    values ('00000000-0000-0000-0000-0000000000a5',
            '00000000-0000-0000-0000-0000000000d1', 8)$$,
  '42501',
  null,
  'a learner cannot write progress for someone else'
);

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a5","role":"authenticated"}';

select is(
  (select count(*) from public.user_progress)::int, 0,
  'another learner cannot read the first learner''s progress'
);

select is(
  (select count(*) from public.user_stats)::int, 0,
  'another learner cannot read the first learner''s stats'
);

reset role;

-- ===========================================================================
-- Structural guarantees
-- ===========================================================================

select is(
  (select count(*)::int from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0,
  'every table in the public schema has row level security enabled'
);

select ok(
  (select public from storage.buckets where id = 'audio'),
  'the audio bucket is readable by anyone'
);

select is(
  (select count(*)::int from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname like 'audio:%' and cmd in ('INSERT', 'UPDATE', 'DELETE')),
  3,
  'audio uploads, replacements and deletions are each gated by a policy'
);

select * from finish();
rollback;
