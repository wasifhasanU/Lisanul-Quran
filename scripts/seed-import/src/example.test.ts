import { describe, expect, it } from 'vitest';
import { chooseExample, isWellKnownShortSurah } from './example.ts';
import type { Ayah } from './parse/tanzil.ts';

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

describe('choosing an example ayah', () => {
  it('prefers a well-known short surah over a long one', () => {
    const chosen = chooseExample(
      [
        { surah: 2, ayah: 255, word: 1 },
        { surah: 112, ayah: 1, word: 2 },
      ],
      AYAHS,
    );
    expect(chosen?.surah).toBe(112);
    expect(chosen?.surfaceForm).toBe('beta');
  });

  it('prefers the shortest ayah among equally well-known surahs', () => {
    const chosen = chooseExample(
      [
        { surah: 112, ayah: 1, word: 1 },
        { surah: 114, ayah: 2, word: 1 },
      ],
      AYAHS,
    );
    expect(chosen?.surah).toBe(114);
  });

  it('returns the inflected surface form at that position', () => {
    const chosen = chooseExample([{ surah: 114, ayah: 2, word: 2 }], AYAHS);
    expect(chosen?.surfaceForm).toBe('epsilon');
    expect(chosen?.wordPosition).toBe(2);
  });

  it('gives nothing rather than guessing when the ayah is unknown', () => {
    expect(chooseExample([{ surah: 50, ayah: 1, word: 1 }], AYAHS)).toBeNull();
  });

  it('treats al-Fatiha and juz amma as well known', () => {
    expect(isWellKnownShortSurah(1)).toBe(true);
    expect(isWellKnownShortSurah(78)).toBe(true);
    expect(isWellKnownShortSurah(114)).toBe(true);
    expect(isWellKnownShortSurah(2)).toBe(false);
  });
});
