-- The portal's team: the email a profile is known by, and taking access away.
--
-- Two columns were added to profiles so an admin can run the team from the
-- portal. Both are worth fixing in tests, for opposite reasons: the email must
-- never say anything other than what auth.users says, and access_revoked_at
-- must never be written by the person it is about.
--
-- No Quranic content appears in this file (CLAUDE.md rule 1).

begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

-- ---------------------------------------------------------------------------
-- Fixtures (created as the migration role, which bypasses RLS)
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'learner-team@test.local'),
  ('00000000-0000-0000-0000-0000000000f2', 'editor-team@test.local'),
  ('00000000-0000-0000-0000-0000000000f3', 'admin-team@test.local');

update public.profiles set role = 'editor'
  where id = '00000000-0000-0000-0000-0000000000f2';
update public.profiles set role = 'admin'
  where id = '00000000-0000-0000-0000-0000000000f3';

-- The learner below stands for somebody an admin removed a while ago: their row
-- is still here, carrying their name on whatever they did, and marked.
update public.profiles set access_revoked_at = now()
  where id = '00000000-0000-0000-0000-0000000000f1';

-- ---------------------------------------------------------------------------
-- The columns, and the copy of the email
-- ---------------------------------------------------------------------------

select has_column('public', 'profiles', 'email', 'profiles knows the address an account is known by');
select has_column('public', 'profiles', 'access_revoked_at', 'profiles can say access was taken away');

select is(
  (select email from public.profiles where id = '00000000-0000-0000-0000-0000000000f2'),
  'editor-team@test.local',
  'a new account arrives with its email copied onto the profile'
);

select is(
  (select access_revoked_at from public.profiles where id = '00000000-0000-0000-0000-0000000000f2'),
  null,
  'and with its access intact'
);

update auth.users set email = 'moved@test.local'
  where id = '00000000-0000-0000-0000-0000000000f2';

select is(
  (select email from public.profiles where id = '00000000-0000-0000-0000-0000000000f2'),
  'moved@test.local',
  'an email change in auth.users follows through to the profile'
);

update auth.users set email = 'editor-team@test.local'
  where id = '00000000-0000-0000-0000-0000000000f2';

-- ---------------------------------------------------------------------------
-- A learner: may read nobody but themselves, may change neither column
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';

select is(
  (select count(*) from public.profiles)::int, 1,
  'a learner sees only their own profile'
);

select throws_ok(
  $$update public.profiles set email = 'someone-else@test.local'
    where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '42501',
  null,
  'a learner cannot make their profile claim an address the account does not have'
);

select throws_ok(
  $$update public.profiles set access_revoked_at = null
    where id = '00000000-0000-0000-0000-0000000000f1'$$,
  '42501',
  null,
  'somebody who was removed cannot give themselves access back'
);

-- ---------------------------------------------------------------------------
-- An editor: on the team, so may read it, but may not change who is on it
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';

select is(
  (select count(*) from public.profiles)::int, 3,
  'portal staff can see the whole team'
);

-- Row Level Security filters rather than refuses: an editor's update matches no
-- row it is allowed to write, so it changes nothing and raises nothing.
update public.profiles set access_revoked_at = null
  where id = '00000000-0000-0000-0000-0000000000f1';

select isnt(
  (select access_revoked_at from public.profiles where id = '00000000-0000-0000-0000-0000000000f1'),
  null,
  'an editor cannot give anybody access back'
);

select throws_ok(
  $$update public.profiles set role = 'admin'
    where id = '00000000-0000-0000-0000-0000000000f2'$$,
  '42501',
  null,
  'and cannot promote themselves'
);

-- ---------------------------------------------------------------------------
-- An admin: the only one who can
-- ---------------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f3","role":"authenticated"}';

select lives_ok(
  $$update public.profiles set role = 'learner', access_revoked_at = now()
    where id = '00000000-0000-0000-0000-0000000000f2'$$,
  'an admin can take access away'
);

select isnt(
  (select access_revoked_at from public.profiles where id = '00000000-0000-0000-0000-0000000000f2'),
  null,
  'and the row says so'
);

select lives_ok(
  $$update public.profiles set access_revoked_at = null
    where id = '00000000-0000-0000-0000-0000000000f2'$$,
  'and can give it back'
);

reset role;

select * from finish();
rollback;
