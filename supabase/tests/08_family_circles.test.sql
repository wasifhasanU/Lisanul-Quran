-- Family circles: the only thing in this app that leaves the device.
--
-- What these tests fix in place: the tables cannot be read at all, not by a
-- logged-out visitor and not by a signed-in one; the only way in is a member
-- id with the secret that came with it; a wrong secret is refused; a code
-- opens nothing but a join; a circle has a size and will not grow past it; and
-- leaving takes everything of that member with it.
--
-- No Quranic content of any kind appears in this file: a circle holds first
-- names and dates, and nothing else (CLAUDE.md rule 1).

begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

-- ---------------------------------------------------------------------------
-- Closed by construction
-- ---------------------------------------------------------------------------

select ok(
  (select relrowsecurity from pg_class where oid = 'public.circles'::regclass),
  'row level security is enabled on circles'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.circle_members'::regclass),
  'row level security is enabled on circle_members'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.circle_days'::regclass),
  'row level security is enabled on circle_days'
);

select is(
  (select count(*) from pg_policies
    where schemaname = 'public'
      and tablename in ('circles', 'circle_members', 'circle_days'))::int,
  0,
  'the circle tables have no policies at all: the functions are the only way in'
);

-- ---------------------------------------------------------------------------
-- A device with no sign-in, which is every learner
-- ---------------------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '';

select throws_ok(
  'select count(*) from public.circle_members',
  '42501',
  null,
  'a logged-out visitor cannot read the members of any circle'
);

select throws_ok(
  'select count(*) from public.circle_days',
  '42501',
  null,
  'a logged-out visitor cannot read what anybody studied'
);

select throws_ok(
  'select count(*) from public.circles',
  '42501',
  null,
  'a logged-out visitor cannot list the circles, or their codes'
);

select throws_ok(
  $$select public.circle_of(gen_random_uuid(), gen_random_uuid())$$,
  '42501',
  null,
  'the check behind the functions cannot be called directly'
);

-- ---------------------------------------------------------------------------
-- Making one, and joining it
-- ---------------------------------------------------------------------------

create temporary table made as
  select * from public.create_circle('Amma');

select is(
  (select length(code) from made), 6,
  'a new circle has a six-character code to read out'
);

select ok(
  (select code ~ '^[A-Z2-9]{6}$' from made),
  'the code leaves out the letters that are misread aloud'
);

select throws_ok(
  $$select public.create_circle('   ')$$,
  '22023',
  null,
  'a circle cannot be made without a name to put in it'
);

create temporary table joined as
  select * from public.join_circle((select code from made), 'Abdur');

select is(
  (select count(*) from joined)::int, 1,
  'the right code lets somebody in'
);

select isnt(
  (select member_secret from joined), (select member_secret from made),
  'each member gets their own secret'
);

select throws_ok(
  $$select public.join_circle('ZZZZZZ', 'Nobody')$$,
  '22023',
  null,
  'a code that belongs to no circle lets nobody in'
);

-- ---------------------------------------------------------------------------
-- Reading it needs the secret, not the code
-- ---------------------------------------------------------------------------

select is(
  jsonb_array_length(
    (select public.circle_state((select member_id from made), (select member_secret from made))
      -> 'members')
  ),
  2,
  'a member sees everybody in the circle'
);

select is(
  (select public.circle_state((select member_id from made), (select member_secret from made))
    ->> 'code'),
  (select code from made),
  'a member can read the code out to invite somebody else'
);

select throws_ok(
  format(
    $$select public.circle_state(%L, %L)$$,
    (select member_id from made),
    gen_random_uuid()
  ),
  '28000',
  null,
  'a member id without its secret reads nothing'
);

select throws_ok(
  format($$select public.circle_state(%L, %L)$$, gen_random_uuid(), gen_random_uuid()),
  '28000',
  null,
  'an invented member reads nothing'
);

-- ---------------------------------------------------------------------------
-- Saying a day was studied
-- ---------------------------------------------------------------------------

select lives_ok(
  format(
    $$select public.circle_studied(%L, %L, current_date, 1)$$,
    (select member_id from made),
    (select member_secret from made)
  ),
  'a member can say they studied today'
);

select lives_ok(
  format(
    $$select public.circle_studied(%L, %L, current_date, 2)$$,
    (select member_id from made),
    (select member_secret from made)
  ),
  'and again later the same day'
);

select is(
  (
    select (member -> 'days' -> 0 ->> 'lessons')::int
    from jsonb_array_elements(
      public.circle_state((select member_id from made), (select member_secret from made))
        -> 'members'
    ) as member
    where member ->> 'id' = (select member_id::text from made)
  ),
  3,
  'the day holds what was done across the whole of it'
);

select throws_ok(
  format(
    $$select public.circle_studied(%L, %L, current_date - 30, 1)$$,
    (select member_id from made),
    (select member_secret from made)
  ),
  '22023',
  null,
  'a device cannot fill in a month of somebody else''s past'
);

select throws_ok(
  format(
    $$select public.circle_studied(%L, %L, current_date, 1)$$,
    (select member_id from made),
    gen_random_uuid()
  ),
  '28000',
  null,
  'and cannot record a day for a member whose secret it does not hold'
);

-- ---------------------------------------------------------------------------
-- A circle is a family, not a crowd
-- ---------------------------------------------------------------------------

do $$
declare
  room integer := public.circle_limit();
  filling text := (select code from made);
begin
  -- Two are in already.
  for extra in 3..room loop
    perform public.join_circle(filling, 'Someone');
  end loop;
end;
$$;

select throws_ok(
  format($$select public.join_circle(%L, 'One too many')$$, (select code from made)),
  '22023',
  null,
  'a full circle takes nobody else, however good the code is'
);

-- ---------------------------------------------------------------------------
-- Leaving
-- ---------------------------------------------------------------------------

select lives_ok(
  format(
    $$select public.leave_circle(%L, %L)$$,
    (select member_id from joined),
    (select member_secret from joined)
  ),
  'a member can leave'
);

select is(
  jsonb_array_length(
    (select public.circle_state((select member_id from made), (select member_secret from made))
      -> 'members')
  ),
  public.circle_limit() - 1,
  'and is gone from the circle the moment they do'
);

select throws_ok(
  format(
    $$select public.circle_state(%L, %L)$$,
    (select member_id from joined),
    (select member_secret from joined)
  ),
  '28000',
  null,
  'somebody who has left can read nothing more'
);

select * from finish();
rollback;
