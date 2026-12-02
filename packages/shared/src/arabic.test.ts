import { describe, expect, it } from 'vitest';
import { formMatch, readsAsSameWord, withoutCaseEnding } from './arabic.js';

/**
 * Comparing how a word is written.
 *
 * None of the Arabic below is Quranic text. The words are ordinary Arabic
 * dictionary words with their marks moved about on purpose, so the rule itself
 * can be tested without writing verses into a test file (CLAUDE.md rule 1).
 */

/** "a book", bare and with the three case endings. */
const BOOK = 'كِتَاب';
const BOOK_NOMINATIVE = 'كِتَابٌ';
const BOOK_GENITIVE = 'كِتَابٍ';
/** "the book" — the same word with the article written onto it. */
const THE_BOOK = 'ٱلْكِتَاب';
/** "he wrote" — same root, a different word to read. */
const WROTE = 'كَتَبَ';

describe('withoutCaseEnding', () => {
  it('drops the ending a sentence put on the last letter', () => {
    expect(withoutCaseEnding(BOOK_NOMINATIVE)).toBe(BOOK);
    expect(withoutCaseEnding(BOOK_GENITIVE)).toBe(BOOK);
  });

  it('leaves a word that has no final mark alone', () => {
    expect(withoutCaseEnding(BOOK)).toBe(BOOK);
  });

  it('keeps shadda, which belongs to the word and not to the sentence', () => {
    // أَنَّ and أَن are two words. Dropping the shadda would merge them.
    expect(withoutCaseEnding('أَنَّ')).toBe('أَنَّ');
  });

  it('drops the alef an accusative ending is written on', () => {
    // كِتَابًا is كِتَاب with an ending; the alef is there to carry the
    // fathatan. It is the one letter this ever removes, and only there.
    expect(withoutCaseEnding('كِتَابًا')).toBe('كِتَاب');
  });

  it('never drops any other letter', () => {
    expect(withoutCaseEnding(WROTE)).toBe('كَتَب');
    expect(withoutCaseEnding(BOOK)).toBe(BOOK);
    // A plain alef with no fathatan before it belongs to the word.
    expect(withoutCaseEnding('دَعَا')).toBe('دَعَا');
  });
});

describe('formMatch', () => {
  it('calls the same spelling exact', () => {
    expect(formMatch(BOOK, BOOK)).toBe('exact');
  });

  it('calls a different final vowel a case ending', () => {
    expect(formMatch(BOOK, BOOK_NOMINATIVE)).toBe('case-ending');
    expect(formMatch(BOOK_NOMINATIVE, BOOK_GENITIVE)).toBe('case-ending');
  });

  it('calls the accusative alef a case ending too', () => {
    expect(formMatch(BOOK, 'كِتَابًا')).toBe('case-ending');
  });

  it('ignores the marks that say how a word is recited', () => {
    // The small high meem of iqlab and the small zero over a silent letter
    // belong to the recitation, not to the spelling a dictionary gives.
    expect(formMatch('ذَنب', 'ذَنۢبٍ')).toBe('case-ending');
    expect(formMatch('أُولَٰٓئِك', 'أُو۟لَٰٓئِكَ')).toBe('case-ending');
    expect(formMatch('أَنَاۢ', 'أَنَا۠')).toBe('case-ending');
  });

  it('still keeps a superscript alef, which stands in for a letter', () => {
    expect(formMatch('إِبْرَاهِيم', 'إِبْرَٰهِيمَ')).toBe('closest');
  });

  it('calls anything else closest, article included', () => {
    expect(formMatch(BOOK, THE_BOOK)).toBe('closest');
    expect(formMatch(BOOK, WROTE)).toBe('closest');
  });

  it('keeps words apart that differ inside rather than at the end', () => {
    // مِن ("from") and مَن ("who") are two words with one skeleton. Nothing
    // here may ever let one stand for the other.
    expect(formMatch('مِن', 'مَن')).toBe('closest');
    expect(formMatch('أَن', 'أَنَّ')).toBe('closest');
  });
});

describe('readsAsSameWord', () => {
  it('is true for both matching tiers and false otherwise', () => {
    expect(readsAsSameWord(BOOK, BOOK)).toBe(true);
    expect(readsAsSameWord(BOOK, BOOK_GENITIVE)).toBe(true);
    expect(readsAsSameWord(BOOK, THE_BOOK)).toBe(false);
    expect(readsAsSameWord(BOOK, WROTE)).toBe(false);
  });
});
