/**
 * Shared constants. Content values (word meanings, translations, Arabic text)
 * never live here — they come from the database, filled in by experts.
 */

/** Roles a profile can hold, in increasing order of capability. */
export const USER_ROLES = ['learner', 'editor', 'reviewer', 'admin'] as const;

/** The lifecycle of a word. Learners only ever see `published`. */
export const WORD_STATUSES = ['draft', 'in_review', 'approved', 'published'] as const;

/** The only word status the learner app is allowed to read. */
export const LEARNER_VISIBLE_STATUS = 'published' as const;

export const WORD_TYPES = ['noun', 'verb', 'particle', 'pronoun', 'other'] as const;

/**
 * The lifecycle of everything that is not a word: stories, feelings cards and
 * heroes. One stage shorter than a word's, and with the same ending — the
 * learner app reads `published` and nothing else.
 */
export const CONTENT_STATUSES = ['draft', 'ready_for_review', 'published'] as const;

/**
 * What a hero is remembered for. The roster of people is large and open; these
 * are the few buckets a learner's own behaviour can be matched against, so a
 * name rarely repeats (spec 3.6).
 */
export const HERO_TRAITS = [
  'consistency',
  'patience',
  'generosity',
  'returning',
  'learning',
] as const;

export const LEVEL_KINDS = ['foundation', 'core', 'group'] as const;

/** Roles allowed to create and edit draft content in the portal. */
export const CONTENT_ROLES = ['editor', 'reviewer', 'admin'] as const;

/** Roles allowed to upload audio to the `audio` storage bucket. */
export const AUDIO_UPLOAD_ROLES = CONTENT_ROLES;

/** Storage bucket holding word audio. Public read, restricted write. */
export const AUDIO_BUCKET = 'audio';

/** Supported interface languages. */
export const LOCALES = ['bn', 'en'] as const;
export const DEFAULT_LOCALE = 'bn' as const;

/**
 * Spaced-repetition strength bounds. `strength` is an integer box number;
 * the review schedule itself is defined by the learning feature, not here.
 */
export const MIN_STRENGTH = 0;
export const MAX_STRENGTH = 8;

/** Defaults for a brand-new learner's stats row. */
export const DEFAULT_DAILY_GOAL_MINUTES = 10;
