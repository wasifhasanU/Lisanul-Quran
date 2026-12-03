-- What a word is about, so Level 3 can be taught by subject.
--
-- The course runs in three levels: the first two are graded by what a word is
-- and how often it occurs, and the third is arranged by subject — Allah's
-- names, faith, worship, the hereafter, and so on. The grouping has to live
-- with the word rather than in the app, because an expert will move words
-- between subjects and that must not mean an app release.
--
-- `subject_source` says where the subject came from. `corpus` means the
-- Quranic Arabic Corpus ontology names a concept for this word and its own
-- classification decided the subject; `suggested` means nothing in the
-- ontology covers it and the import read the subject from the English
-- meaning. Neither is a verdict: `subject_confirmed` is false until a
-- hafiz/alem says otherwise in the portal, exactly like `expert_reviewed`.
--
-- Nothing here touches what a word means. The subject is organisation.

alter table public.words
  add column subject text,
  add column subject_source text,
  add column subject_confirmed boolean not null default false;

comment on column public.words.subject is
  'What the word is about: one of the course subjects. Organisation only — it never affects the word''s meaning.';
comment on column public.words.subject_source is
  'corpus (the Quranic Arabic Corpus ontology named the concept) or suggested (read from the English meaning by the import).';
comment on column public.words.subject_confirmed is
  'True once an expert has agreed the subject. Imported words start false, however the subject was arrived at.';

alter table public.words
  add constraint words_subject_known check (
    subject is null
    or subject in (
      'allah', 'faith', 'knowledge', 'worship', 'akhirah', 'people', 'family',
      'life', 'body', 'nature', 'place', 'ethics', 'speech', 'action',
      'quantity', 'everyday'
    )
  );

alter table public.words
  add constraint words_subject_source_known check (
    subject_source is null or subject_source in ('corpus', 'suggested')
  );

-- A subject with no source behind it would be a guess with nobody to ask.
alter table public.words
  add constraint words_subject_has_a_source check (
    (subject is null and subject_source is null)
    or (subject is not null and subject_source is not null)
  );

-- The portal's queue is "subjects nobody has confirmed yet", so index that side.
create index words_subject_unconfirmed_idx
  on public.words (subject, sort_order)
  where subject is not null and not subject_confirmed;
