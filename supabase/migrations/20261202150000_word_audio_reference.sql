-- Where a word is recited from, which is not where it is illustrated.
--
-- Until now the learner app played the example ayah's word position, because
-- that was the only position a word had. The example is chosen to teach — a
-- short, familiar verse — and the word standing in it is usually inflected:
-- قَالَ is taught with 89:24, where the written word is يَقُولُ. Pressing play
-- on the card played "yaqūlu": the right verse, the wrong word.
--
-- So a word now carries its own audio reference, chosen by how the word is
-- written rather than by what reads well (scripts/seed-import/src/recitation.ts
-- explains the rule). Nothing about the example changes.
--
-- No audio is stored here or anywhere else in this project. Quran Foundation's
-- terms do not permit re-hosting their recitations, so these three numbers are
-- all we keep: the `word-audio` edge function turns them into a URL on their
-- CDN at the moment a learner presses play.

alter table public.words
  add column audio_surah smallint,
  add column audio_ayah smallint,
  add column audio_word_position smallint,
  add column audio_form text,
  add column audio_match text;

comment on column public.words.audio_surah is
  'Surah of the verse the recitation is read from. Not necessarily the example''s surah.';
comment on column public.words.audio_ayah is
  'Ayah of the verse the recitation is read from.';
comment on column public.words.audio_word_position is
  'Position of the word within that ayah, 1-indexed, as the Uthmani text splits it.';
comment on column public.words.audio_form is
  'The written word at that position, with its harakat — what a learner actually hears.';
comment on column public.words.audio_match is
  'How closely audio_form matches this word: exact, case-ending (same word, different final vowel), or closest (no verse writes it this way — flagged for an expert).';

-- A reference is all three numbers or none of them. A half-set reference would
-- send the edge function looking for a word in an unnamed surah.
alter table public.words
  add constraint words_audio_reference_complete check (
    (audio_surah is null and audio_ayah is null and audio_word_position is null)
    or (audio_surah is not null and audio_ayah is not null and audio_word_position is not null)
  );

alter table public.words
  add constraint words_audio_reference_in_range check (
    audio_surah is null
    or (audio_surah between 1 and 114 and audio_ayah >= 1 and audio_word_position >= 1)
  );

alter table public.words
  add constraint words_audio_match_known check (
    audio_match is null or audio_match in ('exact', 'case-ending', 'closest')
  );

-- The words an expert has to settle: a learner reading one of these hears a
-- different word, because no verse writes it the way the card does.
create index words_audio_needs_expert_idx
  on public.words (unit_id, sort_order)
  where audio_match = 'closest';
