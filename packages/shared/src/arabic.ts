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
  /**
   * The same word as the text happens to write it: a different final vowel
   * (قَوْمٌ for قَوْم), the alef that carries one (لَيْلًا for لَيْل), or the
   * recitation marks the Uthmani script adds (ذَنۢبٍ for ذَنب).
   */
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
 * The alef an accusative ending is written on: لَيْلًا is لَيْل with the
 * ending its sentence gave it, and the alef is there to carry the fathatan,
 * not because the word has one.
 *
 * It is the one place a letter is dropped, and only ever immediately after a
 * fathatan, where it is part of the ending rather than part of the word.
 */
const TANWEEN_CARRIER = /ً[اى]$/u;

/**
 * Marks the Uthmani script writes above and below the line to guide
 * recitation: the small high meem of iqlab in ذَنۢب, the small zero over a
 * silent letter in أُو۟لَٰٓئِكَ, and the rest of the range.
 *
 * They say how a word is recited, not which word it is, and a dictionary does
 * not write them — so they are ignored when comparing a card with the text.
 * The superscript alef (U+0670) is NOT one of them: it stands in for a letter,
 * and إِبْرَاهِيم and إِبْرَٰهِيمَ are spelled differently, not annotated
 * differently.
 */
const ANNOTATION_MARKS = /[ۖ-ۭ]/gu;

/**
 * The word without the ending its sentence gave it, for comparison only.
 *
 * Trailing marks go, and with them the alef that carries a fathatan. Nothing
 * else: no other letter is ever removed, so this cannot turn one word into
 * another by dropping a consonant.
 */
export function withoutCaseEnding(arabic: string): string {
  let word = arabic;
  for (;;) {
    const characters = [...word];
    let end = characters.length;
    while (end > 0 && isCaseMark(characters[end - 1]!.codePointAt(0) ?? 0)) end -= 1;
    const trimmed = characters.slice(0, end).join('');
    const withoutCarrier = trimmed.replace(TANWEEN_CARRIER, '');
    if (withoutCarrier === word) return word;
    word = withoutCarrier;
  }
}

/** The form that comparison works on: no recitation marks, no case ending. */
export function comparableForm(arabic: string): string {
  return withoutCaseEnding(arabic.replace(ANNOTATION_MARKS, ''));
}

/** How a written form in the text compares with the word on the card. */
export function formMatch(cardArabic: string, writtenForm: string): FormMatch {
  if (writtenForm === cardArabic) return 'exact';
  if (comparableForm(writtenForm) === comparableForm(cardArabic)) return 'case-ending';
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
