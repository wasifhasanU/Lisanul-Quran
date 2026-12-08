-- The journey's regions: course structure everyone can read, only staff can
-- write, and nothing in it can hide unpublished work.
--
-- Fixture note: the Arabic below is the word "tajriba" (an experiment), used
-- as a test marker, and the place is an invented test region. No Quranic text
-- or meaning appears in this file (CLAUDE.md rule 1).

begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into public.regions (key, number, name_en, name_bn, about_en, about_bn, anchor_ayahs, theme)
values (
  'test-region', 901, 'Test region', 'পরীক্ষা অঞ্চল', 'A place for tests.', 'পরীক্ষার জায়গা।',
  '[{"surah": 96, "first": 1, "last": 5}]'::jsonb,
  '{"glow": "#1E4B3A", "ground": "#0B241B", "accent": "#D9B866"}'::jsonb
);

insert into public.levels (id, number, name_bn, name_en, kind, sort_order)
values ('00000000-0000-0000-0000-00000000b001', 905, 'যাত্রা', 'The journey', 'core', 905);

insert into public.units (id, level_id, number, title_bn, title_en, sort_order)
values (
  '00000000-0000-0000-0000-00000000b002',
  '00000000-0000-0000-0000-00000000b001',
  1, 'পরীক্ষা অঞ্চল', 'Test region', 1
);

insert into public.words (
  id, unit_id, sort_order, arabic, word_type, status, published_at, region
)
values (
  '00000000-0000-0000-0000-00000000b003', '00000000-0000-0000-0000-00000000b002',
  1, 'تَجْرِبَة', 'noun', 'published', now(), 'test-region'
),
(
  '00000000-0000-0000-0000-00000000b004', '00000000-0000-0000-0000-00000000b002',
  2, 'تَجْرِبَة', 'noun', 'draft', null, 'test-region'
);

-- ---------------------------------------------------------------------------
-- What the table will and will not hold
-- ---------------------------------------------------------------------------

select ok(
  (select rowsecurity from pg_tables where schemaname = 'public' and tablename = 'regions'),
  'row level security is on for regions'
);

-- Positions are checked at the end of the transaction, so that two regions
-- can swap places in one statement. Asking for the check now is what lets a
-- test see the refusal.
set constraints public.regions_number_unique immediate;

select throws_ok(
  $$insert into public.regions (key, number, name_en, name_bn)
    values ('another', 901, 'Another', 'অন্য')$$,
  '23505',
  null,
  'two places cannot share a position in the journey'
);

select lives_ok(
  $$update public.regions set number = 902 where key = 'test-region'$$,
  'and a place can move to a free position'
);

select throws_ok(
  $$insert into public.regions (key, number, name_en, name_bn, anchor_ayahs)
    values ('bad-anchors', 912, 'Bad', 'খারাপ', '"96:1"'::jsonb)$$,
  '23514',
  null,
  'anchor ayahs must be a list, not a string'
);

select throws_ok(
  $$insert into public.regions (key, number, name_en, name_bn)
    values ('nameless', 913, '', 'নামহীন')$$,
  '23514',
  null,
  'a place without a name is refused'
);

select is(
  (select background_path from public.regions where key = 'test-region'),
  null,
  'a place has no drawing until someone makes one, and that is not an error'
);

-- ---------------------------------------------------------------------------
-- A word's place on the path
-- ---------------------------------------------------------------------------

select throws_ok(
  $$update public.words set region = 'nowhere'
    where id = '00000000-0000-0000-0000-00000000b003'$$,
  '23503',
  null,
  'a word cannot be taught at a place that does not exist'
);

select lives_ok(
  $$update public.words set region = null
    where id = '00000000-0000-0000-0000-00000000b003'$$,
  'a word may be on no part of the path at all'
);

select lives_ok(
  $$update public.words set region = 'test-region'
    where id = '00000000-0000-0000-0000-00000000b003'$$,
  'and be put back on it'
);

-- ---------------------------------------------------------------------------
-- What a logged-out learner sees
-- ---------------------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '';

select is(
  (select name_bn from public.regions where key = 'test-region'),
  'পরীক্ষা অঞ্চল',
  'a logged-out learner can read a region, because the path is drawn from it'
);

select throws_ok(
  $$insert into public.regions (key, number, name_en, name_bn)
    values ('mine', 914, 'Mine', 'আমার')$$,
  '42501',
  null,
  'and cannot add one'
);

-- The region is readable; the draft word taught there is still invisible.
select is(
  (select count(*)::int from public.words where region = 'test-region'),
  1,
  'reading a region does not reveal the draft words taught there'
);

reset role;

select * from finish();
rollback;
