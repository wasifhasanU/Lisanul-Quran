-- The content library: stories, feelings cards and heroes.
--
-- The rule being tested is the one in CLAUDE.md: a learner — logged out or
-- signed in — reads published rows and nothing else, on every one of these
-- tables. Then the workflow around it: who may write what, who publishes, and
-- that sending work back to its author says why.
--
-- Fixture note: no Quranic text appears in this file. The ayah text below is
-- the word 'tajriba' (an experiment), used as a marker in a row that is never
-- shown to anyone.

begin;
create extension if not exists pgtap with schema extensions;

select plan(37);

-- ---------------------------------------------------------------------------
-- Fixtures
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'c-learner@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'c-editor@test.local'),
  ('00000000-0000-0000-0000-0000000000e3', 'c-reviewer@test.local'),
  ('00000000-0000-0000-0000-0000000000e4', 'c-admin@test.local');

update public.profiles set role = 'editor'   where id = '00000000-0000-0000-0000-0000000000e2';
update public.profiles set role = 'reviewer' where id = '00000000-0000-0000-0000-0000000000e3';
update public.profiles set role = 'admin'    where id = '00000000-0000-0000-0000-0000000000e4';

-- ---------------------------------------------------------------------------
-- The tables are locked down at all
-- ---------------------------------------------------------------------------

select ok(
  (select bool_and(rowsecurity) from pg_tables
    where schemaname = 'public'
      and tablename in ('stories', 'story_ayahs', 'feelings', 'feeling_cards',
                        'heroes', 'content_comments')),
  'row level security is on for every table in the content library'
);

-- The feelings themselves ship with the app, because the jar is always open.
select is(
  (select count(*)::int from public.feelings),
  7,
  'the jar opens with seven feelings on it'
);

select is(
  (select count(*)::int from public.feeling_cards),
  0,
  'and no cards behind them: the content is an expert’s to write'
);

select is(
  (select count(*)::int from public.stories) + (select count(*)::int from public.heroes),
  0,
  'no stories and no heroes are invented by a migration'
);

-- ===========================================================================
-- An editor writes a story
-- ===========================================================================

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';

insert into public.stories (id, slug, title_en, title_bn, body_en)
values ('00000000-0000-0000-0000-0000000000f1', 'test-story', 'Test story', 'পরীক্ষা', 'A test.');

select is(
  (select status from public.stories where slug = 'test-story')::text,
  'draft',
  'a story an editor writes starts as a draft'
);

select is(
  (select created_by from public.stories where slug = 'test-story'),
  '00000000-0000-0000-0000-0000000000e2'::uuid,
  'and is recorded as theirs'
);

select throws_ok(
  $$insert into public.stories (slug, title_en, status, published_at)
    values ('smuggled', 'Smuggled', 'published', now())$$,
  '42501',
  null,
  'an editor cannot write a story straight into the library'
);

select throws_ok(
  $$update public.stories set status = 'published'
    where slug = 'test-story'$$,
  '42501',
  null,
  'nor publish one afterwards'
);

select lives_ok(
  $$update public.stories set status = 'ready_for_review' where slug = 'test-story'$$,
  'but may hand it on to be reviewed'
);

-- A row an editor may not write to is simply not theirs to write: the policy
-- matches nothing, so the update passes over it and changes nothing.
update public.stories set title_en = 'Changed' where slug = 'test-story';

select is(
  (select title_en from public.stories where slug = 'test-story'),
  'Test story',
  'and cannot keep editing it once it is in review'
);

-- ===========================================================================
-- A reviewer — the alem — is the one who publishes
-- ===========================================================================

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated"}';

select throws_ok(
  $$update public.stories set status = 'draft' where slug = 'test-story'$$,
  '42501',
  null,
  'sending work back to its author has to say why'
);

insert into public.content_comments (kind, target_id, author_id, body)
values (
  'stories', '00000000-0000-0000-0000-0000000000f1',
  '00000000-0000-0000-0000-0000000000e3', 'Name the book this comes from.'
);

select lives_ok(
  $$update public.stories set status = 'draft' where slug = 'test-story'$$,
  'with a comment on it, it goes back'
);

select lives_ok(
  $$update public.stories set status = 'ready_for_review' where slug = 'test-story'$$,
  'and comes forward again'
);

select lives_ok(
  $$update public.stories set status = 'published' where slug = 'test-story'$$,
  'a reviewer publishes it'
);

select is(
  (select reviewed_by from public.stories where slug = 'test-story'),
  '00000000-0000-0000-0000-0000000000e3'::uuid,
  'and is recorded as the one who checked it'
);

select ok(
  (select published_at is not null from public.stories where slug = 'test-story'),
  'a published story carries the time it was published'
);

-- The ayahs a story quotes belong to it.
insert into public.story_ayahs (story_id, surah, ayah, arabic_text, sort_order)
values ('00000000-0000-0000-0000-0000000000f1', 96, 1, 'تَجْرِبَة', 1);

select throws_ok(
  $$insert into public.story_ayahs (story_id, surah, ayah, arabic_text)
    values ('00000000-0000-0000-0000-0000000000f1', 115, 1, 'تَجْرِبَة')$$,
  '23514',
  null,
  'there is no surah 115'
);

-- ===========================================================================
-- A feelings card and a hero, through the same flow
-- ===========================================================================

-- A card starts blank: nothing about it is invented to get it created.
insert into public.feeling_cards (id, feeling)
values ('00000000-0000-0000-0000-0000000000f2', 'sad');

select is(
  (select arabic_text from public.feeling_cards where id = '00000000-0000-0000-0000-0000000000f2'),
  '',
  'a new feelings card is empty until an expert writes it'
);

select throws_ok(
  $$update public.feeling_cards
    set status = 'ready_for_review' where id = '00000000-0000-0000-0000-0000000000f2';
    update public.feeling_cards
    set status = 'published' where id = '00000000-0000-0000-0000-0000000000f2'$$,
  '23514',
  null,
  'and an empty card cannot be published'
);

update public.feeling_cards
set status = 'draft', surah = 94, ayah = 5, arabic_text = 'تَجْرِبَة',
    lesson_en = 'A test lesson.'
where id = '00000000-0000-0000-0000-0000000000f2';

insert into public.heroes (id, slug, trait, name_en)
values ('00000000-0000-0000-0000-0000000000f3', 'test-hero', 'consistency', 'Test hero');

select throws_ok(
  $$update public.heroes set status = 'ready_for_review' where slug = 'test-hero';
    update public.heroes set status = 'published' where slug = 'test-hero'$$,
  '23514',
  null,
  'a hero with nothing said about them cannot be published'
);

update public.heroes set status = 'draft' where slug = 'test-hero';

select throws_ok(
  $$insert into public.feeling_cards (feeling) values ('no-such-feeling')$$,
  '23503',
  null,
  'a card has to be about a feeling the jar actually offers'
);

select throws_ok(
  $$update public.feeling_cards set status = 'published'
    where id = '00000000-0000-0000-0000-0000000000f2'$$,
  '42501',
  null,
  'a card cannot jump from draft to published without being read'
);

select lives_ok(
  $$update public.feeling_cards set status = 'ready_for_review'
    where id = '00000000-0000-0000-0000-0000000000f2';
    update public.feeling_cards set status = 'published'
    where id = '00000000-0000-0000-0000-0000000000f2'$$,
  'a reviewer reads it, then publishes it'
);

select is(
  (select status from public.heroes where slug = 'test-hero')::text,
  'draft',
  'and a hero nobody has reviewed stays a draft'
);

-- ===========================================================================
-- What a learner can see
-- ===========================================================================

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

select is(
  (select count(*)::int from public.stories),
  1,
  'a signed-in learner sees the published story'
);

select is(
  (select count(*)::int from public.heroes),
  0,
  'and not the hero that is still a draft'
);

select is(
  (select count(*)::int from public.feeling_cards),
  1,
  'they see a published feelings card'
);

select is(
  (select count(*)::int from public.content_comments),
  0,
  'and none of what the reviewers said to each other'
);

update public.stories set title_en = 'Mine now' where slug = 'test-story';

select is(
  (select title_en from public.stories where slug = 'test-story'),
  'Test story',
  'a learner cannot rewrite a story'
);

select throws_ok(
  $$insert into public.heroes (slug, trait, name_en) values ('mine', 'patience', 'Mine')$$,
  '42501',
  null,
  'nor add a hero of their own'
);

-- ===========================================================================
-- What a logged-out visitor can see
-- ===========================================================================

set local role anon;
set local request.jwt.claims = '';

select is(
  (select count(*)::int from public.stories),
  1,
  'a logged-out visitor sees the published story'
);

select is(
  (select count(*)::int from public.story_ayahs),
  1,
  'and the ayahs it quotes'
);

select is(
  (select count(*)::int from public.feelings),
  7,
  'the jar is open to them too: the feelings are labels, not content'
);

select is(
  (select count(*)::int from public.feeling_cards),
  1,
  'with the published card behind it'
);

select is(
  (select count(*)::int from public.heroes),
  0,
  'and no sight of unpublished heroes'
);

select throws_ok(
  $$insert into public.stories (slug, title_en) values ('anon-story', 'Anon')$$,
  '42501',
  null,
  'a logged-out visitor writes nothing'
);

-- A draft story's ayahs are as invisible as the story.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e4","role":"authenticated"}';

insert into public.stories (id, slug, title_en)
values ('00000000-0000-0000-0000-0000000000f4', 'unpublished', 'Unpublished');
insert into public.story_ayahs (story_id, surah, ayah, arabic_text)
values ('00000000-0000-0000-0000-0000000000f4', 96, 2, 'تَجْرِبَة');

set local role anon;
set local request.jwt.claims = '';

select is(
  (select count(*)::int from public.story_ayahs),
  1,
  'the ayahs of an unpublished story stay with it, out of sight'
);

select finish();
rollback;
