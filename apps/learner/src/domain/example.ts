import { readsAsSameWord } from '@lisanul/shared';
import type { LearnerWord } from '../data/types.ts';
import type { WordExample } from '@lisanul/shared';

/**
 * What the example ayah actually shows.
 *
 * The import prefers an ayah that writes the word as the card does, but the
 * Quran does not always offer one: آتَى is never written آتَى on its own. The
 * card is then illustrated with another form, and a learner who cannot yet
 * read would take the highlighted word for the word being taught.
 *
 * So the card says which form is standing there. That is all these helpers do —
 * they read what is already stored and compare it; nothing here edits, guesses
 * at or supplies Quranic text (CLAUDE.md rule 1).
 */

/** An ayah's words, split the same way everywhere that shows one. */
export function ayahTokens(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

/** The word standing at the example's own position, or null if there is none. */
export function formShownIn(example: WordExample | undefined): string | null {
  if (!example || example.word_position === null) return null;
  return ayahTokens(example.arabic_text)[example.word_position - 1] ?? null;
}

/**
 * The form on screen when it is not the one on the card, or null when the
 * example shows the card's word — including when it differs only in the final
 * vowel, which is the same word and needs no explaining.
 */
export function unexpectedForm(word: LearnerWord): string | null {
  const shown = formShownIn(word.examples[0]);
  if (!shown) return null;
  return readsAsSameWord(word.arabic, shown) ? null : shown;
}
