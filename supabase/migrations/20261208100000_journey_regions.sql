-- ---------------------------------------------------------------------------
-- regions — the places the journey travels through
--
-- The course stops being a list of units and becomes one continuous path
-- through named places: Cave Hira, where the first word was given; the river
-- a mother set her child on; the valley a hoopoe brought news from. Each
-- place is anchored to the ayahs that tell what happened there, and the words
-- a learner meets at a place are the words those ayahs hold.
--
-- What lives here is a reference and a palette. No Quranic text is stored in
-- this table: `anchor_ayahs` names verses by number, and the text itself is
-- read from Tanzil at import time and shown from `word_examples` (CLAUDE.md
-- rule 1). Nothing in this table decides what a word means.
--
-- The levels and units tables stay as they are. The import now makes one
-- level — the journey — with one unit per region, so the portal keeps working
-- unchanged while the learner app reads `words.region` and draws a single
-- path. Nothing is dropped: a course that was arranged in levels can be read
-- back out of the migrations if it is ever wanted.
-- ---------------------------------------------------------------------------

create table public.regions (
  key text primary key check (length(btrim(key)) > 0),

  -- Where this place comes in the journey, from 1. The order is the order a
  -- learner travels in, and it is decided by the words: see
  -- scripts/seed-import/src/journey.ts.
  --
  -- No two places share a position, but the check waits until the end of the
  -- transaction. Regions move: when the words put Mount Tur where Badr was
  -- and Badr where Mount Tur was, one statement writing both would break
  -- uniqueness halfway through and refuse a swap that is perfectly good once
  -- it is finished.
  number integer not null check (number > 0),
  constraint regions_number_unique unique (number) deferrable initially deferred,

  name_en text not null check (length(btrim(name_en)) > 0),
  name_bn text not null check (length(btrim(name_bn)) > 0),
  -- One line on what happened here, shown on the region's card.
  about_en text not null default '',
  about_bn text not null default '',

  -- The ayahs this place is anchored to, as
  -- [{"surah": 96, "first": 1, "last": 5}]. Verse numbers only.
  anchor_ayahs jsonb not null default '[]'::jsonb,

  -- The region's own colouring: {"glow": "#1E4B3A", "ground": "#0B241B",
  -- "accent": "#D9B866"}. Hex colours, read by the learner app's path.
  theme jsonb not null default '{}'::jsonb,

  -- Where the drawing of this place lives, once there is one. Null until
  -- then, and the app draws the path without it.
  background_path text,

  sources jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint regions_anchor_ayahs_is_array check (jsonb_typeof(anchor_ayahs) = 'array'),
  constraint regions_theme_is_object check (jsonb_typeof(theme) = 'object'),
  constraint regions_sources_is_object check (jsonb_typeof(sources) = 'object')
);

create index regions_number_idx on public.regions (number);

create trigger regions_set_updated_at
  before update on public.regions
  for each row execute function public.set_updated_at();

comment on table public.regions is
  'The places the journey travels through. Anchor ayahs are verse numbers only; no Quranic text is stored here.';
comment on column public.regions.number is
  'Where the place comes in the journey. Decided by the words, not by hand — see scripts/seed-import/src/journey.ts.';

-- ---------------------------------------------------------------------------
-- words.region — which place a word is taught at
--
-- Nullable, and null for every word that is not on the path: the attached
-- prefixes and the spelling variants that arrive unpublished, and any word an
-- expert writes before deciding where it belongs.
--
-- A word's place in the journey is `sort_order`, which is now one continuous
-- run from the first word to the last.
-- ---------------------------------------------------------------------------

alter table public.words
  add column region text references public.regions (key) on update cascade on delete set null;

comment on column public.words.region is
  'The region of the journey this word is taught at. Null for words that are not on the path.';

-- The learner app reads the whole published path in journey order.
create index words_region_idx on public.words (region, sort_order);

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- Regions are course structure, like levels and units: readable by everyone,
-- including a logged-out learner, and written only by staff. There is no
-- draft state here — a region holds no content, only a place and its colours
-- — so nothing in this table can leak unpublished work.
-- ---------------------------------------------------------------------------

alter table public.regions enable row level security;

revoke all on public.regions from anon, authenticated;
grant select on public.regions to anon, authenticated;
grant insert, update, delete on public.regions to authenticated;

create policy "regions: readable by everyone"
  on public.regions for select
  to anon, authenticated
  using (true);

create policy "regions: staff write them"
  on public.regions for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

create policy "regions: staff add them"
  on public.regions for insert
  to authenticated
  with check (public.is_staff());

create policy "regions: admins remove them"
  on public.regions for delete
  to authenticated
  using (public.is_admin());
