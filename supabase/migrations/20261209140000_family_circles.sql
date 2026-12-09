-- ---------------------------------------------------------------------------
-- Family circles: a streak a family keeps together (spec 2.4)
--
-- The only part of this app that is not kept on one device, so it is built to
-- hold as little as it possibly can. A circle knows three things: that it
-- exists, the first names of the people in it, and which days each of them
-- studied. No progress, no XP, no words, no accuracy, no account, no e-mail,
-- no age — there is nothing here to leak and nothing to rank people by.
--
-- There is still no sign-in anywhere in the learner app, so access is by
-- capability rather than by identity: joining gives a device a member id and a
-- secret, and that pair is the only way to read or write anything. The short
-- code is for joining and for nothing else — it can never be used to read a
-- circle, and no code is ever returned by a read.
--
-- Accordingly the tables themselves are closed: row level security is on and
-- there is not a single policy, so `anon` and `authenticated` can reach
-- nothing directly. Everything goes through the functions at the foot of this
-- file, which check the secret before they answer. That is deliberate — a
-- policy that said `using (true)` on an unguessable id would hand anyone who
-- guessed one a list of children's names.
--
-- Cooperative, never competitive: the day is recorded, the count of lessons is
-- recorded so a family can see what it did together, and nothing orders one
-- person above another. Public leagues are out of scope for children and this
-- cannot become one (spec 6).
-- ---------------------------------------------------------------------------

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  -- Short enough to read down a phone line, from an alphabet with no
  -- 0/O/1/I in it. Never returned by anything but creating or joining.
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);

comment on table public.circles is
  'A family or group of friends keeping a streak together. Holds nothing but its own join code.';

create table public.circle_members (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  -- The capability the device holds. Without it, a member id says nothing.
  secret uuid not null default gen_random_uuid(),
  -- A first name, and for a child's account only ever a first name: the app
  -- sends `sharedName`, which is the same rule a shared card follows (3.3).
  name text not null check (length(btrim(name)) between 1 and 40),
  joined_at timestamptz not null default now()
);

comment on column public.circle_members.secret is
  'Held by the one device that joined. Every function below demands it; nothing ever returns another member''s.';

create index circle_members_circle_idx on public.circle_members (circle_id);

create table public.circle_days (
  member_id uuid not null references public.circle_members (id) on delete cascade,
  -- The learner's own local date, as their device reckons it — the same day
  -- their own streak is counted in.
  day date not null,
  -- How many lessons that day, so a family can see what it did together. Not
  -- a score: nothing sorts members by it.
  lessons integer not null default 1 check (lessons between 1 and 50),
  primary key (member_id, day)
);

comment on table public.circle_days is
  'One row per member per day studied. The whole of what a circle knows about anybody.';

-- ---------------------------------------------------------------------------
-- Row Level Security: on, and with no policies at all
--
-- Nothing reaches these tables except through the functions below. A policy
-- here would be a way in that did not check the secret.
-- ---------------------------------------------------------------------------

alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_days enable row level security;

revoke all on public.circles from anon, authenticated;
revoke all on public.circle_members from anon, authenticated;
revoke all on public.circle_days from anon, authenticated;

-- ---------------------------------------------------------------------------
-- How many people one circle may hold
--
-- A family, not a crowd. It also caps what guessing a code could ever be
-- worth: a full circle takes no more members, whoever asks.
-- ---------------------------------------------------------------------------

create or replace function public.circle_limit()
returns integer
language sql
immutable
as $$ select 8 $$;

-- ---------------------------------------------------------------------------
-- The one way in: a member id and the secret that came with it
-- ---------------------------------------------------------------------------

create or replace function public.circle_of(for_member uuid, member_secret uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  found_circle uuid;
begin
  if for_member is null or member_secret is null then
    raise exception 'circle: who is asking?' using errcode = '28000';
  end if;

  select circle_id into found_circle
  from public.circle_members
  where id = for_member and secret = member_secret;

  if found_circle is null then
    raise exception 'circle: who is asking?' using errcode = '28000';
  end if;

  return found_circle;
end;
$$;

revoke all on function public.circle_of(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Making one
-- ---------------------------------------------------------------------------

create or replace function public.create_circle(member_name text)
returns table (circle_id uuid, code text, member_id uuid, member_secret uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  tidy text := btrim(coalesce(member_name, ''));
  new_code text;
  made public.circles;
  joined public.circle_members;
begin
  if length(tidy) = 0 or length(tidy) > 40 then
    raise exception 'circle: a name is needed to join one' using errcode = '22023';
  end if;

  -- Six characters from an alphabet without the letters that are misread.
  for attempt in 1..20 loop
    new_code := (
      select string_agg(
        substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
               1 + floor(random() * 32)::int, 1),
        ''
      )
      from generate_series(1, 6)
    );
    exit when not exists (select 1 from public.circles c where c.code = new_code);
    new_code := null;
  end loop;

  if new_code is null then
    raise exception 'circle: could not find a free code' using errcode = '55000';
  end if;

  insert into public.circles (code) values (new_code) returning * into made;
  insert into public.circle_members (circle_id, name)
    values (made.id, tidy)
    returning * into joined;

  return query select made.id, made.code, joined.id, joined.secret;
end;
$$;

-- ---------------------------------------------------------------------------
-- Joining one
--
-- The code is matched and never returned. A wrong code and a full circle give
-- the same answer, so the code cannot be probed for.
-- ---------------------------------------------------------------------------

create or replace function public.join_circle(join_code text, member_name text)
returns table (circle_id uuid, member_id uuid, member_secret uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  tidy text := btrim(coalesce(member_name, ''));
  wanted text := upper(btrim(coalesce(join_code, '')));
  found public.circles;
  joined public.circle_members;
begin
  if length(tidy) = 0 or length(tidy) > 40 then
    raise exception 'circle: a name is needed to join one' using errcode = '22023';
  end if;

  select * into found from public.circles c where c.code = wanted;

  if found.id is null
     or (select count(*) from public.circle_members m where m.circle_id = found.id)
        >= public.circle_limit()
  then
    raise exception 'circle: no circle to join with that code' using errcode = '22023';
  end if;

  insert into public.circle_members (circle_id, name)
    values (found.id, tidy)
    returning * into joined;

  return query select found.id, joined.id, joined.secret;
end;
$$;

-- ---------------------------------------------------------------------------
-- Saying that today was studied
--
-- Only for the member whose secret was given, and only for a day near enough
-- to now to be real: a device cannot fill in a year of someone else's past.
-- ---------------------------------------------------------------------------

create or replace function public.circle_studied(
  for_member uuid,
  member_secret uuid,
  on_day date,
  lesson_count integer default 1
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  mine uuid := public.circle_of(for_member, member_secret);
  when_studied date := coalesce(on_day, current_date);
  how_many integer := least(greatest(coalesce(lesson_count, 1), 1), 50);
begin
  -- Time zones put a device up to a day either side of the server's today;
  -- anything further back than that is not a day being lived through.
  if when_studied < current_date - 7 or when_studied > current_date + 1 then
    raise exception 'circle: that is not a day being lived through'
      using errcode = '22023';
  end if;

  -- `mine` is read for one reason only: fetching it proves the right to
  -- write, and raises if the secret does not match.
  insert into public.circle_days (member_id, day, lessons)
  select for_member, when_studied, how_many
  where mine is not null
  on conflict (member_id, day)
    do update set lessons = least(circle_days.lessons + excluded.lessons, 50);
end;
$$;

-- ---------------------------------------------------------------------------
-- Reading the circle
--
-- The names of the people in it and the days they studied, for the last nine
-- weeks — enough to draw a streak and a week's work, and no more history than
-- that. The join code is included so the one who made it can read it out; it
-- is only ever given to somebody already inside.
-- ---------------------------------------------------------------------------

create or replace function public.circle_state(for_member uuid, member_secret uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  mine uuid := public.circle_of(for_member, member_secret);
  answer jsonb;
begin
  select jsonb_build_object(
    'circleId', mine,
    'code', (select c.code from public.circles c where c.id = mine),
    'members', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', m.id,
            'name', m.name,
            'joinedAt', m.joined_at,
            'days', coalesce(
              (
                select jsonb_agg(jsonb_build_object('day', d.day, 'lessons', d.lessons)
                                 order by d.day)
                from public.circle_days d
                where d.member_id = m.id and d.day >= current_date - 63
              ),
              '[]'::jsonb
            )
          )
          order by m.joined_at
        )
        from public.circle_members m
        where m.circle_id = mine
      ),
      '[]'::jsonb
    )
  )
  into answer;

  return answer;
end;
$$;

-- ---------------------------------------------------------------------------
-- Leaving
--
-- Takes the member and every day they recorded with them. A parent who
-- withdraws their agreement in Settings leaves this way, and nothing of the
-- child is left behind. The last one out takes the circle itself.
-- ---------------------------------------------------------------------------

create or replace function public.leave_circle(for_member uuid, member_secret uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  mine uuid := public.circle_of(for_member, member_secret);
begin
  delete from public.circle_members where id = for_member;

  if not exists (select 1 from public.circle_members m where m.circle_id = mine) then
    delete from public.circles where id = mine;
  end if;
end;
$$;

-- Only these five are reachable, and each one asks for the secret first.
revoke all on function public.create_circle(text) from public;
revoke all on function public.join_circle(text, text) from public;
revoke all on function public.circle_studied(uuid, uuid, date, integer) from public;
revoke all on function public.circle_state(uuid, uuid) from public;
revoke all on function public.leave_circle(uuid, uuid) from public;

grant execute on function public.create_circle(text) to anon, authenticated;
grant execute on function public.join_circle(text, text) to anon, authenticated;
grant execute on function public.circle_studied(uuid, uuid, date, integer) to anon, authenticated;
grant execute on function public.circle_state(uuid, uuid) to anon, authenticated;
grant execute on function public.leave_circle(uuid, uuid) to anon, authenticated;
