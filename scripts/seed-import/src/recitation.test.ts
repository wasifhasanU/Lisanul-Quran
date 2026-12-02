import { describe, expect, it } from 'vitest';
import { chooseRecitation, recitationWarning, withoutCaseEnding } from './recitation.ts';
import type { Occurrence } from './example.ts';
import type { Ayah } from './parse/tanzil.ts';

/**
 * Choosing where a word is recited from.
 *
 * None of the Arabic below is Quranic text. The words are ordinary Arabic
 * dictionary words with their vowel marks moved about on purpose, standing in
 * for the verses so the rule itself can be tested: the real text comes from
 * Tanzil at build time and is never written out here (CLAUDE.md rule 1).
 */

/** "a book", with the three case endings and bare. */
const BOOK = 'كِتَاب';
const BOOK_NOMINATIVE = 'كِتَابٌ';
const BOOK_GENITIVE = 'كِتَابٍ';
/** "the book", a different written word that starts the same way. */
const THE_BOOK = 'ٱلْكِتَاب';
/** "he wrote" — same root, written differently throughout. */
const WROTE = 'كَتَبَ';

/** Builds an ayah map from `surah:ayah -> words`. */
function ayahsOf(entries: Record<string, string[]>): Map<string, Ayah> {
  const map = new Map<string, Ayah>();
  for (const [key, words] of Object.entries(entries)) {
    const [surah, ayah] = key.split(':').map(Number);
    map.set(key, { surah: surah!, ayah: ayah!, text: words.join(' '), words });
  }
  return map;
}

const at = (surah: number, ayah: number, word: number, isWholeWord = true): Occurrence => ({
  surah,
  ayah,
  word,
  isWholeWord,
});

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

  it('never drops a letter, only marks', () => {
    expect(withoutCaseEnding(WROTE)).toBe('كَتَب');
    expect(withoutCaseEnding('كِتَابًا')).toBe('كِتَابًا'); // ends in a letter, alef
  });
});

describe('chooseRecitation', () => {
  it('reads the word from a verse that writes it exactly as the card does', () => {
    const ayahs = ayahsOf({ '2:1': [WROTE, BOOK], '3:1': [BOOK] });
    const chosen = chooseRecitation(BOOK, [at(2, 1, 1), at(3, 1, 1)], ayahs);

    expect(chosen).toMatchObject({ surah: 3, ayah: 1, wordPosition: 1, match: 'exact' });
    expect(chosen?.surfaceForm).toBe(BOOK);
  });

  it('prefers an exact match over the position the example uses', () => {
    // This is the bug: the example was chosen to teach, and the word standing
    // in that verse is inflected. The audio must not follow the example.
    const ayahs = ayahsOf({ '2:1': [WROTE], '3:1': [BOOK] });
    const chosen = chooseRecitation(BOOK, [at(2, 1, 1), at(3, 1, 1)], ayahs, {
      surah: 2,
      ayah: 1,
      word: 1,
    });

    expect(chosen).toMatchObject({ surah: 3, ayah: 1, match: 'exact' });
  });

  it('keeps the example position when that position is already exact', () => {
    const ayahs = ayahsOf({ '2:1': [BOOK], '3:1': [BOOK] });
    const chosen = chooseRecitation(BOOK, [at(2, 1, 1), at(3, 1, 1)], ayahs, {
      surah: 3,
      ayah: 1,
      word: 1,
    });

    expect(chosen).toMatchObject({ surah: 3, ayah: 1, match: 'exact' });
  });

  it('accepts a difference of only the final case vowel when nothing is exact', () => {
    const ayahs = ayahsOf({ '2:1': [WROTE], '3:1': [BOOK_GENITIVE] });
    const chosen = chooseRecitation(BOOK, [at(2, 1, 1), at(3, 1, 1)], ayahs);

    expect(chosen).toMatchObject({ surah: 3, ayah: 1, match: 'case-ending' });
    expect(chosen?.surfaceForm).toBe(BOOK_GENITIVE);
  });

  it('takes an exact match over one that differs in its ending', () => {
    const ayahs = ayahsOf({ '2:1': [BOOK_GENITIVE], '3:1': [BOOK_NOMINATIVE] });
    const chosen = chooseRecitation(BOOK_NOMINATIVE, [at(2, 1, 1), at(3, 1, 1)], ayahs);

    expect(chosen).toMatchObject({ surah: 3, ayah: 1, match: 'exact' });
  });

  it('falls back to the closest form, and says that it did', () => {
    const ayahs = ayahsOf({ '2:1': [WROTE], '3:1': [THE_BOOK] });
    const chosen = chooseRecitation(BOOK, [at(2, 1, 1), at(3, 1, 1)], ayahs);

    // Neither is the card's word; the one sharing most letters is the least
    // surprising thing to hear, and it is flagged either way.
    expect(chosen?.match).toBe('closest');
    expect(chosen?.surfaceForm).toBe(THE_BOOK);
    expect(recitationWarning(BOOK, chosen!)).toContain(THE_BOOK);
  });

  it('does not read a word out of a position where it is only part of one', () => {
    // Position 1 holds a longer written word with this one attached inside it;
    // playing that position would play the whole thing.
    const ayahs = ayahsOf({ '2:1': [`وَ${BOOK}`], '3:1': [BOOK] });
    const chosen = chooseRecitation(BOOK, [at(2, 1, 1, false), at(3, 1, 1)], ayahs);

    expect(chosen).toMatchObject({ surah: 3, ayah: 1, match: 'exact' });
  });

  it('chooses the same place on every run', () => {
    const ayahs = ayahsOf({ '5:1': [BOOK], '2:1': [BOOK], '3:1': [BOOK] });
    const occurrences = [at(5, 1, 1), at(2, 1, 1), at(3, 1, 1)];

    expect(chooseRecitation(BOOK, occurrences, ayahs)).toMatchObject({ surah: 2, ayah: 1 });
    expect(chooseRecitation(BOOK, [...occurrences].reverse(), ayahs)).toMatchObject({
      surah: 2,
      ayah: 1,
    });
  });

  it('has nothing to offer when no occurrence is in the text', () => {
    expect(chooseRecitation(BOOK, [at(2, 1, 1)], ayahsOf({}))).toBeNull();
    expect(chooseRecitation(BOOK, [], ayahsOf({ '2:1': [BOOK] }))).toBeNull();
  });

  it('warns only when the learner would hear a different word', () => {
    const exact = {
      surah: 1,
      ayah: 1,
      wordPosition: 1,
      surfaceForm: BOOK,
      match: 'exact',
    } as const;
    const ending = { ...exact, surfaceForm: BOOK_GENITIVE, match: 'case-ending' } as const;

    expect(recitationWarning(BOOK, exact)).toBeNull();
    expect(recitationWarning(BOOK, ending)).toBeNull();
  });
});
