import type { Word, WordExample } from '@lisanul/shared';

/**
 * Where a word sits in the course, as the database has it.
 *
 * The path is drawn from these rather than worked out from a word's position
 * in a list: an expert can move a word to another subject in the portal, and
 * the app should follow without a release.
 */
export interface Placement {
  levelNumber: number;
  levelName: { bn: string; en: string };
  unitNumber: number;
  /** "Unit 3" in the graded levels, "Akhirah 1" in the subject groups. */
  unitName: { bn: string; en: string };
}

/** A published word plus its examples, as the learner app uses it. */
export interface LearnerWord extends Word {
  status: 'published';
  examples: WordExample[];
  /** Null for a word whose level or unit could not be read. */
  placement: Placement | null;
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
