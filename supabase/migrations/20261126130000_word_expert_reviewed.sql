-- Mark whether a word's content has been checked by one of our experts.
--
-- The first 100 words are imported from outside sources (Quranic Arabic Corpus,
-- Tanzil, QUL). Imported is not the same as verified: every imported row lands
-- with expert_reviewed = false and stays that way until a hafiz/alem has read
-- it. The portal surfaces the unreviewed ones so that work has a queue.
--
-- This is deliberately separate from `status`:
--   status          — where a word sits in the editorial workflow
--   expert_reviewed — whether a human expert has vouched for its content
-- A word can be published (so learners see it) and still be unreviewed, which
-- is exactly the state the seed import leaves behind.

alter table public.words
  add column expert_reviewed boolean not null default false;

comment on column public.words.expert_reviewed is
  'True once a hafiz/alem has checked this word''s content. Imported seed words start false; being published does not imply being reviewed.';

-- The portal's queue is "everything not yet reviewed", so index that side only.
create index words_unreviewed_idx
  on public.words (unit_id, sort_order)
  where not expert_reviewed;
