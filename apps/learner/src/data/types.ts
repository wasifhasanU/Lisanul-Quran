import type { Word, WordExample } from '@lisanul/shared';

/**
 * A published word plus its examples, as the learner app uses it.
 *
 * Where it is taught is `region` and `sort_order`, which come from the word
 * itself: the course is one path through places, and a word can be moved in
 * the portal without an app release (see domain/journey.ts).
 */
export interface LearnerWord extends Word {
  status: 'published';
  examples: WordExample[];
}

export type Language = 'bn' | 'en';

/** The meaning in the learner's chosen language, or null if no expert has
 *  supplied one. Never falls back to the other language silently — a missing
 *  Bangla meaning is shown as missing, not quietly replaced by English. */
export function meaningIn(word: LearnerWord, language: Language): string | null {
  const value = language === 'bn' ? word.meaning_bn : word.meaning_en;
  return value && value.trim().length > 0 ? value : null;
}

export function translitIn(word: LearnerWord, language: Language): string | null {
  const value = language === 'bn' ? word.translit_bn : word.translit_en;
  return value && value.trim().length > 0 ? value : null;
}

/**
 * How the word sounds, for a learner who cannot read the script yet.
 *
 * No source transliterates into Bangla, so `translit_bn` is always empty for
 * now and a Bangla learner sees the English transliteration — a real one from
 * a source, rather than something written here (CLAUDE.md rule 1). The day an
 * expert fills `translit_bn`, this picks it up with no further change.
 */
export function transliterationFor(word: LearnerWord, language: Language): string | null {
  return translitIn(word, language) ?? translitIn(word, 'en');
}
