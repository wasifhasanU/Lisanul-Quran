-- Surah names: reference data everyone may read and only staff may write.
--
-- The Bangla name is the point of the table. It arrives empty from the import,
-- because no source names the surahs in Bengali, and an expert fills it later.
-- These tests fix who may do that filling.
--
-- Fixture note: the only Arabic below is a surah name as the source gives it,
-- used here as reference data. No Quranic text or meaning is written in this
-- file (CLAUDE.md rule 1).

begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

-- ---------------------------------------------------------------------------
-- Fixtures (created as the migration role, which bypasses RLS)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'learner2@test.local'),
  ('00000000-0000-0000-0000-0000000000e2', 'editor2@test.local'),
  ('00000000-0000-0000-0000-0000000000e3', 'admin2@test.local');

update public.profiles set role = 'editor'
  where id = '00000000-0000-0000-0000-0000000000e2';
update public.profiles set role = 'admin'
  where id = '00000000-0000-0000-0000-0000000000e3';

insert into public.surahs (number, name_arabic, name_latin, name_simple, name_bn, sources)
values (112, 'الإخلاص', 'Al-''Ikhlāş', 'Al-Ikhlas', null, '{"name": "test"}'::jsonb);

-- ---------------------------------------------------------------------------
-- The table is protected at all
-- ---------------------------------------------------------------------------

select ok(
  (select relrowsecurity from pg_class where oid = 'public.surahs'::regclass),
  'row level security is enabled on surahs'
);

select is(
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'surahs')::int,
  4,
  'surahs has the four policies: read, staff update, admin insert, admin delete'
);

-- ---------------------------------------------------------------------------
-- A logged-out visitor
-- ---------------------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '';

select is(
  (select count(*) from public.surahs)::int, 1,
  'a logged-out visitor can read surah names, which are not lesson content'
);

select is(
  (select name_simple from public.surahs where number = 112), 'Al-Ikhlas',
  'and sees the Latin name, which is what a Bangla learner falls back to'
);

select is(
  (select name_bn from public.surahs where number = 112), null,
  'the Bangla name is empty until an expert writes it — empty, never invented'
);

select throws_ok(
  $$insert into public.surahs (number, name_arabic, name_latin, name_simple)
    values (1, 'x', 'x', 'x')$$,
  '42501',
  null,
  'a logged-out visitor cannot add a surah'
);

select throws_ok(
  $$update public.surahs set name_bn = 'written by nobody' where number = 112$$,
  '42501',
  null,
  'a logged-out visitor cannot write the Bangla name'
);

reset role;

-- ---------------------------------------------------------------------------
-- A learner
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';

select is(
  (select count(*) from public.surahs)::int, 1,
  'a learner can read surah names'
);

update public.surahs set name_bn = 'written by a learner' where number = 112;

reset role;

select is(
  (select count(*) from public.surahs where name_bn = 'written by a learner')::int, 0,
  'a learner''s attempt to write the Bangla name changed no rows'
);

-- ---------------------------------------------------------------------------
-- An editor — the person this field exists for
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';

update public.surahs set name_bn = 'আল-ইখলাস' where number = 112;

select is(
  (select name_bn from public.surahs where number = 112), 'আল-ইখলাস',
  'an editor can write the Bangla name'
);

select throws_ok(
  $$insert into public.surahs (number, name_arabic, name_latin, name_simple)
    values (1, 'x', 'x', 'x')$$,
  '42501',
  null,
  'an editor cannot add a surah — the 114 come from the import, not by hand'
);

select lives_ok(
  $$delete from public.surahs where number = 112$$,
  'an editor''s delete raises nothing...'
);

select is(
  (select count(*) from public.surahs where number = 112)::int, 1,
  '...but removes no row either'
);

reset role;

-- ---------------------------------------------------------------------------
-- An admin
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated"}';

select lives_ok(
  $$insert into public.surahs (number, name_arabic, name_latin, name_simple)
    values (114, 'الناس', 'An-Nās', 'An-Nas')$$,
  'an admin can add a surah'
);

select is(
  (select count(*) from public.surahs)::int, 2,
  'and the row is really there'
);

reset role;

select * from finish();
rollback;
