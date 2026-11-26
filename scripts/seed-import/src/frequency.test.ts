import { describe, expect, it } from 'vitest';
import { countVocabulary, topEntries } from './frequency.ts';
import { wordTypeFor, type Segment } from './parse/corpus.ts';

/**
 * Synthetic segments shaped exactly like corpus rows, so the counting rules can
 * be checked without the licensed corpus file.
 *
 * The scenario: وَبِٱللَّهِ — a conjunction prefix, a preposition prefix and a
 * stem, which is precisely the case where prefix counting matters.
 */
function seg(partial: Partial<Segment> & Pick<Segment, 'form' | 'tag'>): Segment {
  return {
    surah: 1,
    ayah: 1,
    word: 1,
    segment: 1,
    lemma: null,
    root: null,
    ...partial,
  };
}

describe('counting vocabulary', () => {
  it('counts stems by lemma and prefixes by form, so prefixes are not lost', () => {
    const segments: Segment[] = [
      seg({ form: 'wa', tag: 'CONJ', word: 1, segment: 1 }),
      seg({ form: 'bi', tag: 'P', word: 1, segment: 2 }),
      seg({ form: '{ll~ahi', tag: 'PN', lemma: '{ll~ah', word: 1, segment: 3 }),
      seg({ form: 'wa', tag: 'CONJ', ayah: 2, word: 1, segment: 1 }),
      seg({ form: '{ll~ahu', tag: 'PN', lemma: '{ll~ah', ayah: 2, word: 2, segment: 1 }),
    ];

    const entries = countVocabulary(segments);
    const byKey = new Map(entries.map((e) => [e.key, e]));

    expect(byKey.get('form:wa:CONJ')?.count).toBe(2);
    expect(byKey.get('form:bi:P')?.count).toBe(1);
    // Both inflections collapse onto the one lemma.
    expect(byKey.get('lemma:{ll~ah:PN')?.count).toBe(2);
  });

  it('marks attached prefixes as particles', () => {
    const entries = countVocabulary([
      seg({ form: 'wa', tag: 'CONJ' }),
      seg({ form: 'bi', tag: 'P' }),
    ]);
    expect(entries.every((e) => e.wordType === 'particle')).toBe(true);
  });

  it('takes the root the corpus gives most often, and never invents one', () => {
    const entries = countVocabulary([
      seg({ form: 'kitAb', tag: 'N', lemma: 'kitAb', root: 'ktb' }),
      seg({ form: 'kitAbu', tag: 'N', lemma: 'kitAb', root: 'ktb' }),
      seg({ form: 'min', tag: 'P' }),
    ]);
    const byKey = new Map(entries.map((e) => [e.key, e]));
    expect(byKey.get('lemma:kitAb:N')?.root).toBe('ktb');
    // A preposition has no root in the corpus, so it keeps none.
    expect(byKey.get('form:min:P')?.root).toBeNull();
  });

  it('orders by frequency and is stable for ties', () => {
    const entries = topEntries(
      [
        seg({ form: 'b', tag: 'P' }),
        seg({ form: 'a', tag: 'P' }),
        seg({ form: 'c', tag: 'P' }),
        seg({ form: 'c', tag: 'P' }),
      ],
      3,
    );
    expect(entries.map((e) => e.buckwalter)).toEqual(['c', 'a', 'b']);
  });
});

describe('word types', () => {
  it.each([
    ['N', 'noun'],
    ['PN', 'noun'],
    ['ADJ', 'noun'],
    ['V', 'verb'],
    ['PRON', 'pronoun'],
    ['DEM', 'pronoun'],
    ['REL', 'pronoun'],
    ['P', 'particle'],
    ['CONJ', 'particle'],
    ['NEG', 'particle'],
  ])('maps %s to %s', (tag, expected) => {
    expect(wordTypeFor(tag)).toBe(expected);
  });
});
