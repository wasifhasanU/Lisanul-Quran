-- Make the seed import re-runnable.
--
-- Imported words carry an `import_key` inside their existing `sources` jsonb,
-- e.g. {"import_key": "seed-v1:lemma:{ll~ah:PN", ...}. A unique index on that
-- key means a second run of the import updates the same rows instead of
-- creating duplicates, and the guarantee lives in the database rather than in
-- the script's good intentions.
--
-- Words created by hand in the portal have no import_key, so the partial index
-- leaves them alone entirely.

create unique index words_import_key_idx
  on public.words ((sources ->> 'import_key'))
  where sources ? 'import_key';

comment on index public.words_import_key_idx is
  'One row per imported source word. Hand-authored words carry no import_key and are not covered.';

-- Examples are re-imported wholesale for a word, so they need their own
-- identity to avoid piling up on every re-run.
create unique index word_examples_unique_location_idx
  on public.word_examples (word_id, surah, ayah, coalesce(word_position, -1));
