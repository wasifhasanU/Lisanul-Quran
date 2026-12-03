-- A word's subject: organisation an expert can trust, because the row says
-- where it came from and whether anyone has agreed with it.
--
-- Fixture note: the Arabic below is the word "tajriba" (an experiment), used
-- as a test marker. No Quranic text or meaning appears in this file
-- (CLAUDE.md rule 1).

begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into public.levels (id, number, name_bn, name_en, kind, sort_order)
values ('00000000-0000-0000-0000-00000000a001', 904, 'পরীক্ষা', 'Test level', 'core', 904);

insert into public.units (id, level_id, number, title_bn, title_en, sort_order)
values (
  '00000000-0000-0000-0000-00000000a002',
  '00000000-0000-0000-0000-00000000a001',
  1, 'আখিরাত ১', 'Akhirah 1', 1
);

insert into public.words (
  id, unit_id, sort_order, arabic, word_type, status, published_at,
  subject, subject_source
)
values (
  '00000000-0000-0000-0000-00000000a003', '00000000-0000-0000-0000-00000000a002',
  1, 'تَجْرِبَة', 'noun', 'published', now(), 'akhirah', 'suggested'
);

select is(
  (select subject_confirmed from public.words where id = '00000000-0000-0000-0000-00000000a003'),
  false,
  'a subject arrives unconfirmed, however it was arrived at'
);

select throws_ok(
  $$update public.words set subject = 'astronomy'
    where id = '00000000-0000-0000-0000-00000000a003'$$,
  '23514',
  null,
  'a subject outside the course''s own list is refused'
);

select throws_ok(
  $$update public.words set subject_source = 'a hunch'
    where id = '00000000-0000-0000-0000-00000000a003'$$,
  '23514',
  null,
  'a source other than corpus or suggested is refused'
);

select throws_ok(
  $$update public.words set subject_source = null
    where id = '00000000-0000-0000-0000-00000000a003'$$,
  '23514',
  null,
  'a subject with nothing behind it is refused'
);

select lives_ok(
  $$update public.words set subject = null, subject_source = null
    where id = '00000000-0000-0000-0000-00000000a003'$$,
  'a word may have no subject at all'
);

select lives_ok(
  $$update public.words set subject = 'worship', subject_source = 'corpus',
      subject_confirmed = true
    where id = '00000000-0000-0000-0000-00000000a003'$$,
  'and an expert may set one and confirm it'
);

-- ---------------------------------------------------------------------------
-- A learner reads the subject, because the path is built from it
-- ---------------------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '';

select is(
  (select subject from public.words where id = '00000000-0000-0000-0000-00000000a003'),
  'worship',
  'a logged-out learner can read a published word''s subject'
);

select is(
  (select title_en from public.units where id = '00000000-0000-0000-0000-00000000a002'),
  'Akhirah 1',
  'and the name of the group it sits in'
);

reset role;

select * from finish();
rollback;
