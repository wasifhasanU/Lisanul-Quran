/**
 * Comparing how an Arabic word is written.
 *
 * A card teaches a word in its dictionary form, and the Quran writes it as its
 * sentence requires: قَوْم is written قَوْمٌ, قَوْمٍ or قَوْمَ depending on
 * where it stands. Those are the same word wearing different endings, and a
 * learner reading the card should not be told otherwise.
 *
 * A different stem, though — يَقُولُ against قَالَ — is a different word to
 * someone who is still learning to read, and showing one for the other teaches
 * the wrong thing. This module draws that line, and nothing else: it never
 * changes stored text, and the strings it returns are used for comparison only
 * (CLAUDE.md rule 3).
 *
 * It lives in the shared package because the import uses it to pick the example
 * ayah and the recitation, and the learner app uses it to notice when what is
 * on screen is not quite the word on the card. One rule, applied in both.
 */

/** How closely a written form matches the word on the card. */
export type FormMatch =
  /** Written exactly as the card writes it. */
  | 'exact'
  /** The same word with a different final vowel: قَوْمٌ for قَوْم. */
  | 'case-ending'
  /** Neither — a different form of the word, or a different word. */
  | 'closest';

/**
 * The marks an Arabic word wears on its last letter because of its place in a
 * sentence: the three short vowels, their tanween forms, and sukun.
 *
 * Shadda is deliberately absent. It belongs to the word itself — أَنَّ and
 * أَن are two words, not one word twice — so dropping it would merge them.
 */
function isCaseMark(codePoint: number): boolean {
  return (
    // tanween fath, tanween damm, tanween kasr, fatha, damma, kasra
    (codePoint >= 0x064b && codePoint <= 0x0650) || codePoint === 0x0652 // sukun
  );
}

/**
 * The word without the ending its sentence gave it, for comparison only.
 *
 * Only trailing marks go, and only marks: no letter is ever removed, so this
 * cannot turn one word into another by dropping a consonant.
 */
export function withoutCaseEnding(arabic: string): string {
  const characters = [...arabic];
  let end = characters.length;
  while (end > 0 && isCaseMark(characters[end - 1]!.codePointAt(0) ?? 0)) end -= 1;
  return characters.slice(0, end).join('');
}

/** How a written form in the text compares with the word on the card. */
export function formMatch(cardArabic: string, writtenForm: string): FormMatch {
  if (writtenForm === cardArabic) return 'exact';
  if (withoutCaseEnding(writtenForm) === withoutCaseEnding(cardArabic)) return 'case-ending';
  return 'closest';
}

/**
 * True when a learner would read the written form as the card's word.
 *
 * The two matching tiers are treated alike here: a final vowel is what the
 * sentence put there, not a different word to learn.
 */
export function readsAsSameWord(cardArabic: string, writtenForm: string): boolean {
  return formMatch(cardArabic, writtenForm) !== 'closest';
}
