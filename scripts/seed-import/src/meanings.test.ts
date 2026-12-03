import { describe, expect, it } from 'vitest';
import {
  AGREEMENT_THRESHOLD,
  consensusMeaning,
  needsExpertEye,
  sameWrittenWord,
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
  it('keeps the vowels inside a word, which decide which word it is', () => {
    // The passive قُتِلَ is not the active قَتَلَ, and letting it vote put
    // "qutila" on a card reading قَتَلَ.
    expect(sameWrittenWord('قَتَلَ', 'قُتِلَ')).toBe(false);
    expect(sameWrittenWord('كَتَبَ', 'كُتِبَ')).toBe(false);
    expect(sameWrittenWord('قَالَ', 'قُلْ')).toBe(false);
  });

  it('sets the ending aside, which grammar decides', () => {
    expect(sameWrittenWord('كِتَاب', 'كِتَابٌ')).toBe(true);
    expect(sameWrittenWord('كِتَاب', 'كِتَابًا')).toBe(true);
    expect(sameWrittenWord('قَتَلَ', 'قَتَلَ')).toBe(true);
  });

  it('keeps the shadda, wherever the vowel is written around it', () => {
    // Decomposed, رَبِّ ends ب ِ ّ — the vowel before the shadda — so a rule
    // that looked only at the last character would never match رَبّ.
    expect(sameWrittenWord('رَبّ', 'رَبِّ')).toBe(true);
    expect(sameWrittenWord('كُلّ', 'كُلُّ')).toBe(true);
    expect(sameWrittenWord('أَن', 'أَنَّ')).toBe(false);
  });

  it('sets the spelling of the script aside, but never a vowel', () => {
    // Alef wasla, the superscript alef, and the recitation marks.
    expect(sameWrittenWord('ٱلَّذِى', 'الَّذِى')).toBe(true);
    expect(sameWrittenWord('كِتَٰب', 'كِتَاب')).toBe(true);
    expect(sameWrittenWord('ذَنب', 'ذَنۢب')).toBe(true);
    expect(sameWrittenWord('مِن', 'مَن')).toBe(false);
  });

  it('is not fooled by how آ happens to be encoded', () => {
    expect(sameWrittenWord('آتَى', 'آتَى'.normalize('NFD'))).toBe(true);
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

  it('keeps every gloss the source gave, commonest first', () => {
    // The winner is only the first of them; a caller that has a reason to
    // prefer another — the Corpus naming a different meaning — needs to see
    // what else the source said.
    const translations = new Map([
      ['1:1:1', 'he said'],
      ['1:2:1', 'he said'],
      ['1:3:1', 'said'],
    ]);
    const ayahs = ayahMap([
      [1, 1, 'قَالَ'],
      [1, 2, 'قَالَ'],
      [1, 3, 'قَالَ'],
    ]);
    const result = consensusMeaning(
      [occurrence(1, 1, 1), occurrence(1, 2, 1), occurrence(1, 3, 1)],
      translations,
      ayahs,
      'قَالَ',
    );

    expect(result.meaning).toBe('he said');
    expect(result.candidates).toEqual([
      { meaning: 'he said', votes: 2 },
      { meaning: 'said', votes: 1 },
    ]);
  });
});

describe('flagging disagreement', () => {
  const make = (agreement: number): Consensus => ({
    meaning: 'x',
    candidates: [{ meaning: 'x', votes: agreement * 10 }],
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
