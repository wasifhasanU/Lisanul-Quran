-- ---------------------------------------------------------------------------
-- journeys — the path gets a beginning and an end
--
-- Until now the path was one unbroken corridor of places: fourteen of them,
-- and then it simply stopped. A learner who reached the last one had not
-- finished anything; they had run out.
--
-- So the path is cut into journeys. A journey opens somewhere and arrives
-- somewhere: the first opens in the cave where the first word of the Quran
-- was read, and closes in the valley of Sheba, which is the one place on the
-- path Hudhud himself went — he brought back news of a throne and a sun, and
-- that is the ending of the first journey.
--
-- Every place that is already on the path belongs to journey 1, so nothing
-- moves for anyone mid-walk. New places join a journey after the last one;
-- they never reshuffle an existing one. The order itself is now authored in
-- scripts/seed-import/data/journey-order.json rather than worked out afresh
-- on every import, for the same reason.
--
-- No Quranic text is stored here. This column is a number.
-- ---------------------------------------------------------------------------

alter table public.regions
  add column journey integer not null default 1 check (journey > 0);

comment on column public.regions.journey is
  'Which journey this place belongs to, from 1. Journey 1 opens at Cave Hira '
  'and closes at Sheba. A place never changes journey once learners have '
  'walked it: see scripts/seed-import/src/frozen.ts.';

-- The path is read in one go, journey by journey and place by place.
create index regions_journey_number_idx on public.regions (journey, number);
