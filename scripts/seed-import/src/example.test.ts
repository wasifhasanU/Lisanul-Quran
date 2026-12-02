import { describe, expect, it } from 'vitest';
import { chooseExample, isWellKnownShortSurah } from './example.ts';
import type { Ayah } from './parse/tanzil.ts';

/**
 * The ayahs here are stand-ins made of Latin words, not Quranic text: what is
 * being tested is the ordering, and writing verses into a test file is exactly
 * what CLAUDE.md rule 1 forbids. The Arabic that does appear is a card word and
 * the same word with a case ending, because the rule turns on that difference.
 */

function ayah(surah: number, number: number, text: string): [string, Ayah] {
  return [
    `${surah}:${number}`,
    { surah, ayah: number, text, words: text.split(/\s+/).filter(Boolean) },
  ];
}

const AYAHS = new Map<string, Ayah>([
  ayah(2, 255, 'one two three four five six seven eight'),
  ayah(112, 1, 'alpha beta gamma'),
  ayah(114, 2, 'delta epsilon'),
]);

/** A card word that no ayah above writes, so ordering decides everything. */
const UNWRITTEN = 'zeta';

describe('choosing an example ayah', () => {
  it('prefers a well-known short surah over a long one', () => {
    const chosen = chooseExample(
      UNWRITTEN,
      [
        { surah: 2, ayah: 255, word: 1, isWholeWord: true },
        { surah: 112, ayah: 1, word: 2, isWholeWord: true },
      ],
      AYAHS,
    );
    expect(chosen?.surah).toBe(112);
    expect(chosen?.surfaceForm).toBe('beta');
  });

  it('prefers the shortest ayah among equally well-known surahs', () => {
    const chosen = chooseExample(
      UNWRITTEN,
      [
        { surah: 112, ayah: 1, word: 1, isWholeWord: true },
        { surah: 114, ayah: 2, word: 1, isWholeWord: true },
      ],
      AYAHS,
    );
    expect(chosen?.surah).toBe(114);
  });

  it('returns the surface form at that position', () => {
    const chosen = chooseExample(
      UNWRITTEN,
      [{ surah: 114, ayah: 2, word: 2, isWholeWord: true }],
      AYAHS,
    );
    expect(chosen?.surfaceForm).toBe('epsilon');
    expect(chosen?.wordPosition).toBe(2);
  });

  it('prefers an occurrence where the item is the whole word', () => {
    // 112:1 is a well-known short surah, but there the item is only part of a
    // word; 2:255 is long, but the item stands alone. Standing alone wins,
    // because a word-by-word meaning only describes a whole word.
    const chosen = chooseExample(
      UNWRITTEN,
      [
        { surah: 112, ayah: 1, word: 1, isWholeWord: false },
        { surah: 2, ayah: 255, word: 1, isWholeWord: true },
      ],
      AYAHS,
    );
    expect(chosen?.surah).toBe(2);
    expect(chosen?.isWholeWord).toBe(true);
  });

  it('reports when every occurrence is only part of a word', () => {
    const chosen = chooseExample(
      UNWRITTEN,
      [{ surah: 112, ayah: 1, word: 1, isWholeWord: false }],
      AYAHS,
    );
    expect(chosen?.isWholeWord).toBe(false);
  });

  it('gives nothing rather than guessing when the ayah is unknown', () => {
    expect(
      chooseExample(UNWRITTEN, [{ surah: 50, ayah: 1, word: 1, isWholeWord: true }], AYAHS),
    ).toBeNull();
  });

  it('treats al-Fatiha and juz amma as well known', () => {
    expect(isWellKnownShortSurah(1)).toBe(true);
    expect(isWellKnownShortSurah(78)).toBe(true);
    expect(isWellKnownShortSurah(114)).toBe(true);
    expect(isWellKnownShortSurah(2)).toBe(false);
  });
});

describe('showing the word the card teaches', () => {
  it('takes a long ayah that writes the word over a short one that does not', () => {
    // This is قَالَ and 109:1: the easy ayah shows قُلْ, a different word to
    // someone still learning to read. The harder ayah shows the word itself.
    const chosen = chooseExample(
      'alpha',
      [
        { surah: 112, ayah: 1, word: 2, isWholeWord: true }, // short, but "beta"
        { surah: 2, ayah: 255, word: 1, isWholeWord: true }, // long, but "one"
        { surah: 114, ayah: 2, word: 1, isWholeWord: true }, // shortest, "delta"
      ],
      // The long ayah is the only one writing the card's word.
      new Map([...AYAHS, ayah(2, 255, 'alpha two three four five six seven eight')]),
    );

    expect(chosen?.surah).toBe(2);
    expect(chosen?.match).toBe('exact');
  });

  it('counts a different final vowel as the same word', () => {
    // قَوْم and قَوْمٌ are one word; a learner needs no note about the ending.
    const chosen = chooseExample(
      'قَوْم',
      [
        { surah: 114, ayah: 2, word: 1, isWholeWord: true },
        { surah: 112, ayah: 1, word: 1, isWholeWord: true },
      ],
      new Map([...AYAHS, ayah(112, 1, 'قَوْمٌ beta gamma')]),
    );

    expect(chosen?.surah).toBe(112);
    expect(chosen?.match).toBe('case-ending');
  });

  it('prefers the easy ayah among those that write the word', () => {
    const written = new Map([
      ...AYAHS,
      ayah(2, 255, 'alpha two three four five six seven eight'),
      ayah(114, 2, 'alpha epsilon'),
    ]);
    const chosen = chooseExample(
      'alpha',
      [
        { surah: 2, ayah: 255, word: 1, isWholeWord: true },
        { surah: 114, ayah: 2, word: 1, isWholeWord: true },
      ],
      written,
    );

    expect(chosen?.surah).toBe(114);
  });

  it('prefers the exact spelling between two equally easy ayahs', () => {
    const written = new Map([...AYAHS, ayah(113, 2, 'قَوْمٌ epsilon'), ayah(114, 2, 'قَوْم epsilon')]);
    const chosen = chooseExample(
      'قَوْم',
      [
        { surah: 113, ayah: 2, word: 1, isWholeWord: true },
        { surah: 114, ayah: 2, word: 1, isWholeWord: true },
      ],
      written,
    );

    expect(chosen?.surah).toBe(114);
    expect(chosen?.match).toBe('exact');
  });

  it('says so when no ayah writes the word as the card does', () => {
    const chosen = chooseExample(
      UNWRITTEN,
      [{ surah: 114, ayah: 2, word: 1, isWholeWord: true }],
      AYAHS,
    );

    expect(chosen?.match).toBe('closest');
    expect(chosen?.surfaceForm).toBe('delta');
  });
});
