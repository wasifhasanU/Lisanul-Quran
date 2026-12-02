-- A small stand-in for Supabase and pgTAP, so the real migrations and the real
-- test files can run against a throwaway PostgreSQL cluster when Docker is not
-- available. `pnpm db:test` against a local Supabase remains the real thing;
-- this exists so the tests can be run at all rather than not at all.
--
-- Nothing here is ever deployed: it is created in a temporary cluster that is
-- deleted when the run finishes.

create schema if not exists extensions;
create schema if not exists auth;
create schema if not exists tap;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end
$$;

grant usage on schema public, extensions, auth, tap to anon, authenticated, service_role;

-- --- the slice of Supabase auth the migrations rely on ---------------------

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function auth.jwt()
returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;

create or replace function auth.uid()
returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid;
$$;

create or replace function auth.role()
returns text language sql stable as $$
  select auth.jwt() ->> 'role';
$$;

grant execute on function auth.jwt(), auth.uid(), auth.role() to anon, authenticated, service_role;

-- --- the slice of Supabase storage the migrations rely on ------------------

create schema if not exists storage;
grant usage on schema storage to anon, authenticated, service_role;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz not null default now()
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text,
  owner uuid,
  created_at timestamptz not null default now()
);

alter table storage.objects enable row level security;

-- --- the slice of pgTAP the test files use ---------------------------------
--
-- SECURITY DEFINER throughout, because the tests call these while they have
-- switched to the anon or authenticated role, which cannot see tap's tables.

create table if not exists tap.results (
  seq serial primary key,
  ok boolean not null,
  description text,
  diagnostic text
);

-- The declared number of assertions, so a test that says plan(14) and makes
-- 15 is caught here the way real pgTAP catches it.
create table if not exists tap.expected (count integer);

create or replace function tap.record(passed boolean, description text, diagnostic text default null)
returns text language plpgsql security definer set search_path = '' as $$
begin
  insert into tap.results (ok, description, diagnostic) values (passed, description, diagnostic);
  return case when passed then 'ok - ' else 'not ok - ' end || coalesce(description, '');
end
$$;

create or replace function plan(integer)
returns text language plpgsql security definer set search_path = '' as $$
begin
  delete from tap.expected;
  insert into tap.expected (count) values ($1);
  return '1..' || $1::text;
end
$$;

create or replace function finish()
returns setof text language plpgsql security definer set search_path = '' as $$
declare
  failed integer;
  ran integer;
  planned integer;
begin
  select count(*) into failed from tap.results where not ok;
  select count(*) into ran from tap.results;
  select count into planned from tap.expected;
  return query select case when r.ok then 'ok ' else 'not ok ' end || r.seq || ' - ' ||
    coalesce(r.description, '') || coalesce(E'\n  # ' || r.diagnostic, '')
    from tap.results r order by r.seq;
  if planned is not null and ran <> planned then
    raise exception 'pgTAP: planned % assertion(s) but ran %', planned, ran;
  end if;
  if failed > 0 then
    raise exception 'pgTAP: % assertion(s) failed', failed;
  end if;
end
$$;

create or replace function ok(boolean, text default null)
returns text language sql security definer set search_path = '' as $$
  select tap.record(coalesce($1, false), $2,
    case when coalesce($1, false) then null else 'expected true, got ' || coalesce($1::text, 'null') end);
$$;

create or replace function is(anyelement, anyelement, text default null)
returns text language sql security definer set search_path = '' as $$
  select tap.record($1 is not distinct from $2, $3,
    case when $1 is not distinct from $2 then null
    else 'have: ' || coalesce($1::text, 'null') || ' want: ' || coalesce($2::text, 'null') end);
$$;

-- NOT security definer: the whole point is to run the statement as whichever
-- role the test has switched to. Running it as the owner would execute every
-- "this must be refused" statement with superuser rights, and it would succeed.
create or replace function throws_ok(text, text default null, text default null, text default null)
returns text language plpgsql set search_path = '' as $$
declare
  got text;
begin
  execute $1;
  return tap.record(false, coalesce($4, $1), 'no exception was raised');
exception when others then
  got := sqlstate;
  if $2 is not null and got <> $2 then
    return tap.record(false, coalesce($4, $1), 'raised ' || got || ', wanted ' || $2);
  end if;
  return tap.record(true, coalesce($4, $1));
end
$$;

-- Invoker rights, for the same reason as throws_ok.
create or replace function lives_ok(text, text default null)
returns text language plpgsql set search_path = '' as $$
begin
  execute $1;
  return tap.record(true, coalesce($2, $1));
exception when others then
  return tap.record(false, coalesce($2, $1), 'raised ' || sqlstate || ': ' || sqlerrm);
end
$$;

create or replace function cmp_ok(anyelement, text, anyelement, text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  passed boolean;
begin
  execute format('select $1 %s $2', $2) into passed using $1, $3;
  return tap.record(coalesce(passed, false), $4,
    case when coalesce(passed, false) then null
    else 'have: ' || coalesce($1::text, 'null') || ' ' || $2 || ' want: ' ||
      coalesce($3::text, 'null') end);
end
$$;

grant execute on all functions in schema tap to public;
grant execute on function plan(integer), finish(), ok(boolean, text) to public;
grant execute on function throws_ok(text, text, text, text), lives_ok(text, text) to public;
grant execute on function cmp_ok(anyelement, text, anyelement, text) to public;
