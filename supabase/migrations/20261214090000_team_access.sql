-- The portal's own team: who is in it, and what an admin may change.
--
-- Roles already lived in public.profiles and already decided every write. Two
-- things were missing before an admin could run the team from the portal
-- instead of the Supabase dashboard:
--
--   email              An admin needs to know who a row is. A profile knew only
--                      a display name, which somebody who has just been invited
--                      has not set yet, so the team list had nothing to show
--                      but a truncated uuid.
--
--   access_revoked_at  Taking somebody's access away keeps their row. Every
--                      piece of authorship in this database — word_history
--                      .changed_by, words.reviewed_by, content created_by —
--                      points at profiles and is `on delete set null`, so
--                      deleting the account would quietly un-credit the work
--                      they did on Quranic content. Instead the auth account is
--                      barred from signing in and the role drops to learner.
--                      This column is how the portal knows to say so.
--
-- Nothing here is content: an email address and a timestamp.

alter table public.profiles
  add column if not exists email text,
  add column if not exists access_revoked_at timestamptz;

comment on column public.profiles.email is
  'The account''s email, copied from auth.users so the portal can show who a row is.';
comment on column public.profiles.access_revoked_at is
  'When an admin took portal access away. The auth account is banned at the same time; the row stays so past work keeps its author.';

-- ---------------------------------------------------------------------------
-- Keeping the copy of the email true
-- ---------------------------------------------------------------------------

-- Replaces the version in the init migration: same behaviour, plus the email.
-- A new account is still always a learner; a role is an explicit admin action.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, email, role)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    new.email,
    'learner'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

comment on function public.sync_profile_email() is
  'Follows an email change in auth.users through to the profile copy.';

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.sync_profile_email();

-- Everyone who already has an account.
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id
  and p.email is distinct from u.email;

-- ---------------------------------------------------------------------------
-- Only an admin may change the two new columns
-- ---------------------------------------------------------------------------

-- `profiles: update own` lets a person edit their own row, which is right for a
-- display name and wrong for these two: nobody rewrites the address their
-- account is known by, and nobody lifts their own suspension. The role column
-- already has guard_profile_role_change; this is the same guard for the rest.
--
-- The email is a copy, so the rule is not "who may change it" but "it may only
-- ever say what auth.users says" — which lets the sync trigger above through
-- whoever's request caused the change, and lets nothing else write it at all.
--
-- Lifting a ban is an auth change the browser cannot make anyway, so clearing
-- access_revoked_at alone would restore nothing — but a row that lies about who
-- has access is worth preventing all the same.
create or replace function public.guard_profile_access_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email
     and new.email is distinct from (select u.email from auth.users u where u.id = new.id) then
    raise exception 'A profile email only ever mirrors auth.users'
      using errcode = '42501';
  end if;

  if new.access_revoked_at is distinct from old.access_revoked_at then
    -- No end user in the request (a migration, the seed, psql, the service
    -- role): an operator acting directly on the database, allow it.
    if auth.uid() is not null and coalesce(
      (select p.role from public.profiles p where p.id = auth.uid()),
      'learner'
    ) <> 'admin' then
      raise exception 'Only an admin may take portal access away or give it back'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_access_fields on public.profiles;
create trigger profiles_guard_access_fields
  before update on public.profiles
  for each row execute function public.guard_profile_access_fields();
