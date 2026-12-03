import { readsAsSameWord } from '@lisanul/shared';
import type { PortalWord } from './words.ts';

/**
 * Narrowing a few hundred words down to the ones an expert is looking for.
 *
 * Kept apart from the screen so the rules can be read and tested on their
 * own: which words count as flagged, which are missing a transliteration,
 * which show a different form of the word in their example.
 */

export type Tri = 'any' | 'yes' | 'no';

export interface WordFilters {
  /** A level's `number`, or 'any'. */
  level: string;
  /** A unit's title, so a subject group can be picked, or 'any'. */
  group: string;
  subject: string;
  status: string;
  reviewed: Tri;
  flagged: Tri;
  subjectConfirmed: Tri;
  exampleAnotherForm: Tri;
  missingTransliteration: Tri;
  search: string;
}

export const NO_FILTERS: WordFilters = {
  level: 'any',
  group: 'any',
  subject: 'any',
  status: 'any',
  reviewed: 'any',
  flagged: 'any',
  subjectConfirmed: 'any',
  exampleAnotherForm: 'any',
  missingTransliteration: 'any',
  search: '',
};

/** A word is flagged when the import left a note for an expert on it. */
export function isFlagged(word: PortalWord): boolean {
  return (word.expert_note ?? '').trim().length > 0;
}

/** The form standing where the example highlights it, if there is one. */
export function formShownInExample(word: PortalWord): string | null {
  const example = word.word_examples[0];
  if (!example || example.word_position === null) return null;
  return example.arabic_text.split(/\s+/).filter(Boolean)[example.word_position - 1] ?? null;
}

/** True when that form is a different word from the one on the card. */
export function exampleShowsAnotherForm(word: PortalWord): boolean {
  const shown = formShownInExample(word);
  return shown !== null && !readsAsSameWord(word.arabic, shown);
}

const yesNo = (value: Tri, fact: boolean) => value === 'any' || (value === 'yes' ? fact : !fact);

/** Arabic, meanings and transliterations, folded for a forgiving search. */
function haystack(word: PortalWord): string {
  return [
    word.arabic,
    word.root ?? '',
    word.meaning_bn ?? '',
    word.meaning_en ?? '',
    word.translit_bn ?? '',
    word.translit_en ?? '',
  ]
    .join(' ')
    .toLowerCase();
}

export function matches(word: PortalWord, filters: WordFilters): boolean {
  const level = word.units?.levels?.number;
  if (filters.level !== 'any' && String(level ?? '') !== filters.level) return false;
  if (filters.group !== 'any' && (word.units?.title_en ?? '') !== filters.group) return false;
  if (filters.subject !== 'any' && (word.subject ?? '') !== filters.subject) return false;
  if (filters.status !== 'any' && word.status !== filters.status) return false;

  if (!yesNo(filters.reviewed, word.expert_reviewed)) return false;
  if (!yesNo(filters.flagged, isFlagged(word))) return false;
  if (!yesNo(filters.subjectConfirmed, word.subject_confirmed)) return false;
  if (!yesNo(filters.exampleAnotherForm, exampleShowsAnotherForm(word))) return false;
  if (!yesNo(filters.missingTransliteration, !word.translit_en && !word.translit_bn)) return false;

  const search = filters.search.trim().toLowerCase();
  if (search.length > 0 && !haystack(word).includes(search)) return false;

  return true;
}

export function applyFilters(words: readonly PortalWord[], filters: WordFilters): PortalWord[] {
  return words.filter((word) => matches(word, filters));
}

/**
 * The queues, which are the filters an expert reaches for most.
 *
 * "To review" is ordered by level, so Level 1 — the words a learner meets
 * first — is settled first.
 */
export const QUEUES = {
  review: { ...NO_FILTERS, reviewed: 'no', status: 'published' } as WordFilters,
  buildingBlocks: { ...NO_FILTERS, level: '0' } as WordFilters,
  variantForms: { ...NO_FILTERS, level: '-1' } as WordFilters,
  missingTransliteration: { ...NO_FILTERS, missingTransliteration: 'yes' } as WordFilters,
} as const;
