import { describe, expect, it } from 'vitest';
import {
  AGREEMENT_THRESHOLD,
  consensusMeaning,
  needsExpertEye,
  sameSkeleton,
  stripBracketed,
  type Consensus,
} from './meanings.ts';
import type { Occurrence } from './frequency.ts';
import type { Ayah } from './parse/tanzil.ts';

describe('stripping bracketed additions', () => {
  it.each([
    ['(is) of', 'of'],
    ['[they]', 'they'],
    ['(to) a land', 'a land'],
    ['(are the) Verses', 'Verses'],
    ['(soon) they will know', 'they will know'],
    ['(যিনি) রব', 'রব'],
    ['মধ্যে (লিপিবদ্ধ)', 'মধ্যে'],
  ])('turns %s into %s', (input, expected) => {
    expect(stripBracketed(input)).toBe(expected);
  });

  it('leaves a plain gloss alone', () => {
    expect(stripBracketed('Allah')).toBe('Allah');
    expect(stripBracketed('আল্লাহ')).toBe('আল্লাহ');
  });

  it('unwraps a gloss that is entirely bracketed', () => {
    // Here the brackets wrap the meaning rather than adding to it.
    expect(stripBracketed('(and)')).toBe('and');
    expect(stripBracketed('[their]')).toBe('their');
  });

  it('never returns an empty meaning', () => {
    expect(stripBracketed('()')).toBe('()');
    expect(stripBracketed('   ')).toBe('');
  });
});

describe('comparing Arabic forms', () => {
  it('ignores harakat when asking whether two forms are the same word', () => {
    expect(sameSkeleton('قَالَ', 'قال')).toBe(true);
    expect(sameSkeleton('رَبِّ', 'رب')).toBe(true);
  });

  it('still tells different words apart', () => {
    expect(sameSkeleton('قَالَ', 'قُلْ')).toBe(false);
  });
});

function ayahMap(entries: Array<[number, number, string]>): Map<string, Ayah> {
  return new Map(
    entries.map(([surah, ayah, text]) => [
      `${surah}:${ayah}`,
      { surah, ayah, text, words: text.split(/\s+/).filter(Boolean) },
    ]),
  );
}

function occurrence(surah: number, ayah: number, word: number, isWholeWord = true): Occurrence {
  return { surah, ayah, word, isWholeWord };
}

describe('consensus meaning', () => {
  const ayahs = ayahMap([
    [1, 1, 'قَالَ زيد'],
    [1, 2, 'قَالَ عمرو'],
    [1, 3, 'قَالَ بكر'],
    [1, 4, 'قَالُوا۟ قوم'],
  ]);

  it('takes the gloss most occurrences agree on', () => {
    const translations = new Map([
      ['1:1:1', 'he said'],
      ['1:2:1', 'he said'],
      ['1:3:1', 'He will say'],
    ]);
    const result = consensusMeaning(
      [occurrence(1, 1, 1), occurrence(1, 2, 1), occurrence(1, 3, 1)],
      translations,
      ayahs,
      'قَالَ',
    );
    expect(result.meaning).toBe('he said');
    expect(result.agreeing).toBe(2);
    expect(result.considered).toBe(3);
    expect(result.agreement).toBeCloseTo(2 / 3);
  });

  it('prefers occurrences written as the lemma is written', () => {
    const translations = new Map([
      ['1:1:1', 'he said'],
      ['1:4:1', 'they said'],
      ['1:4:2', 'they said'],
    ]);
    const result = consensusMeaning(
      [occurrence(1, 1, 1), occurrence(1, 4, 1), occurrence(1, 4, 2)],
      translations,
      ayahs,
      'قَالَ',
    );
    // 1:4 is قَالُوا۟, a different form, so its two votes do not drown the one
    // occurrence that is actually قَالَ.
    expect(result.meaning).toBe('he said');
    expect(result.fromLemmaForm).toBe(true);
  });

  it('falls back to every complete-word occurrence when none match the lemma', () => {
    const translations = new Map([['1:4:1', 'they said']]);
    const result = consensusMeaning([occurrence(1, 4, 1)], translations, ayahs, 'قَالَ');
    expect(result.meaning).toBe('they said');
    expect(result.fromLemmaForm).toBe(false);
  });

  it('strips brackets before counting, so variants agree', () => {
    const translations = new Map([
      ['1:1:1', '(and) he said'],
      ['1:2:1', 'he said'],
      ['1:3:1', '[he] said'],
    ]);
    const result = consensusMeaning(
      [occurrence(1, 1, 1), occurrence(1, 2, 1), occurrence(1, 3, 1)],
      translations,
      ayahs,
      'قَالَ',
    );
    expect(result.meaning).toBe('he said');
    expect(result.agreeing).toBe(2);
  });

  it('ignores occurrences that are only part of a word', () => {
    const result = consensusMeaning(
      [occurrence(1, 1, 1, false)],
      new Map([['1:1:1', 'and the mountains']]),
      ayahs,
      'وَ',
    );
    expect(result.meaning).toBeNull();
    expect(result.considered).toBe(0);
  });

  it('gives nothing when no source has a gloss, rather than inventing one', () => {
    const result = consensusMeaning([occurrence(1, 1, 1)], new Map(), ayahs, 'قَالَ');
    expect(result.meaning).toBeNull();
  });

  it('is stable across rebuilds when votes tie', () => {
    const translations = new Map([
      ['1:1:1', 'zebra'],
      ['1:2:1', 'ox'],
    ]);
    const build = () =>
      consensusMeaning([occurrence(1, 1, 1), occurrence(1, 2, 1)], translations, ayahs, 'قَالَ');
    expect(build().meaning).toBe(build().meaning);
    // Shorter gloss wins a tie.
    expect(build().meaning).toBe('ox');
  });
});

describe('flagging disagreement', () => {
  const make = (agreement: number): Consensus => ({
    meaning: 'x',
    considered: 10,
    agreeing: agreement * 10,
    agreement,
    fromLemmaForm: true,
  });

  it('flags anything under the threshold', () => {
    expect(AGREEMENT_THRESHOLD).toBe(0.3);
    expect(needsExpertEye(make(0.29))).toBe(true);
    expect(needsExpertEye(make(0.3))).toBe(false);
    expect(needsExpertEye(make(0.49))).toBe(false);
    expect(needsExpertEye(make(0.9))).toBe(false);
  });

  it('does not flag a word that simply has no meaning', () => {
    expect(needsExpertEye({ ...make(0), meaning: null })).toBe(false);
  });
});
