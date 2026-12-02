-- A word's audio reference: three numbers saying where the word itself is
-- recited, kept apart from the example ayah it is taught with.
--
-- The rule these tests hold down is that a reference is whole or absent. A
-- half-written one — a surah with no ayah — would send the edge function
-- looking for a word nowhere in particular, and the learner would get silence
-- with no explanation.
--
-- Fixture note: the Arabic below is the word "tajriba" (an experiment), used as
-- a test marker, and the verse numbers point at nothing in particular. No
-- Quranic text or meaning appears in this file (CLAUDE.md rule 1).

begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

-- ---------------------------------------------------------------------------
-- Fixtures (created as the migration role, which bypasses RLS)
-- ---------------------------------------------------------------------------

insert into public.levels (id, number, name_bn, name_en, kind, sort_order)
values ('00000000-0000-0000-0000-0000000000f1', 903, 'পরীক্ষা', 'Test level', 'core', 903);

insert into public.units (id, level_id, number, title_bn, title_en, sort_order)
values (
  '00000000-0000-0000-0000-0000000000f2',
  '00000000-0000-0000-0000-0000000000f1',
  1, 'পরীক্ষা', 'Test unit', 1
);

-- A published word taught with one verse and recited from another, which is
-- the whole point of the column: the example is chosen to read well, the
-- recitation to sound like the card.
insert into public.words (
  id, unit_id, sort_order, arabic, word_type, status, published_at,
  audio_surah, audio_ayah, audio_word_position, audio_form, audio_match
)
values (
  '00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000f2',
  1, 'تَجْرِبَة', 'noun', 'published', now(),
  7, 11, 3, 'تَجْرِبَة', 'exact'
);

insert into public.word_examples (word_id, surah, ayah, word_position, arabic_text)
values ('00000000-0000-0000-0000-0000000000f3', 2, 2, 1, 'تَجْرِبَة');

-- A published word with no reference at all: nothing writes it the way the
-- card does, so it stays silent rather than playing another word.
insert into public.words (id, unit_id, sort_order, arabic, word_type, status, published_at)
values (
  '00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-0000000000f2',
  2, 'تَجْرِبَة', 'noun', 'published', now()
);

-- ---------------------------------------------------------------------------
-- A reference is whole or absent
-- ---------------------------------------------------------------------------

select throws_ok(
  $$update public.words set audio_surah = 7
    where id = '00000000-0000-0000-0000-0000000000f4'$$,
  '23514',
  null,
  'a surah with no ayah and no word position is refused'
);

select throws_ok(
  $$update public.words set audio_surah = 7, audio_ayah = 11
    where id = '00000000-0000-0000-0000-0000000000f4'$$,
  '23514',
  null,
  'a verse with no word position is refused too'
);

select lives_ok(
  $$update public.words
      set audio_surah = 7, audio_ayah = 11, audio_word_position = 3
    where id = '00000000-0000-0000-0000-0000000000f4'$$,
  'all three together are accepted'
);

select lives_ok(
  $$update public.words
      set audio_surah = null, audio_ayah = null, audio_word_position = null
    where id = '00000000-0000-0000-0000-0000000000f4'$$,
  'and so is clearing all three, for a word no verse writes'
);

-- ---------------------------------------------------------------------------
-- The numbers have to be numbers that could exist
-- ---------------------------------------------------------------------------

select throws_ok(
  $$update public.words
      set audio_surah = 115, audio_ayah = 1, audio_word_position = 1
    where id = '00000000-0000-0000-0000-0000000000f4'$$,
  '23514',
  null,
  'there is no surah 115'
);

select throws_ok(
  $$update public.words
      set audio_surah = 7, audio_ayah = 11, audio_word_position = 0
    where id = '00000000-0000-0000-0000-0000000000f4'$$,
  '23514',
  null,
  'word positions start at one'
);

select throws_ok(
  $$update public.words set audio_match = 'close enough'
    where id = '00000000-0000-0000-0000-0000000000f4'$$,
  '23514',
  null,
  'audio_match says exact, case-ending or closest, and nothing else'
);

select lives_ok(
  $$update public.words set audio_match = 'closest'
    where id = '00000000-0000-0000-0000-0000000000f4'$$,
  'closest is one of the three — it is how a word gets flagged for an expert'
);

-- ---------------------------------------------------------------------------
-- A learner can read it, because the app needs it to play anything
-- ---------------------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '';

select is(
  (select audio_surah || ':' || audio_ayah || ':' || audio_word_position
     from public.words where id = '00000000-0000-0000-0000-0000000000f3'),
  '7:11:3',
  'a logged-out learner can read where the word is recited'
);

select ok(
  (select audio_ayah from public.words where id = '00000000-0000-0000-0000-0000000000f3')
    <> (select ayah from public.word_examples
          where word_id = '00000000-0000-0000-0000-0000000000f3'),
  'and that place is not the example ayah — which is the bug this column fixes'
);

reset role;

select * from finish();
rollback;
