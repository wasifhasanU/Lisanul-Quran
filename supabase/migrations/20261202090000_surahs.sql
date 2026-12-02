-- ---------------------------------------------------------------------------
-- surahs — the names of the 114 surahs
--
-- A word card cites its example as "Al-Ikhlas 112:2" rather than "112:2", so
-- the surah names have to live somewhere the learner app can read offline.
--
-- The names come from a source, like everything else (CLAUDE.md rule 1).
-- QUL's surah-name resource carries Arabic and Latin only — nothing on QUL
-- names the surahs in Bengali — so name_bn is deliberately nullable and is
-- imported empty. An expert fills it in the portal; until then the app shows
-- the Latin name to a Bangla learner. Nobody transliterates by hand here.
-- ---------------------------------------------------------------------------

create table public.surahs (
  number integer primary key check (number between 1 and 114),
  name_arabic text not null,
  name_latin text not null,
  name_simple text not null,
  -- Null until an expert writes it. Empty is correct; invented is not.
  name_bn text,
  sources jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger surahs_set_updated_at
  before update on public.surahs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- Surah names are reference data, not lesson content: there is no draft or
-- published state and nothing here is hidden from a logged-out learner. Only
-- staff may write, and only an admin may remove one.
-- ---------------------------------------------------------------------------

alter table public.surahs enable row level security;

revoke all on public.surahs from anon, authenticated;
grant select on public.surahs to anon, authenticated;
grant insert, update, delete on public.surahs to authenticated;

create policy "surahs: readable by everyone"
  on public.surahs for select
  to anon, authenticated
  using (true);

create policy "surahs: staff write the Bangla name"
  on public.surahs for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

create policy "surahs: admins add them"
  on public.surahs for insert
  to authenticated
  with check (public.is_admin());

create policy "surahs: admins remove them"
  on public.surahs for delete
  to authenticated
  using (public.is_admin());
