import { describe, expect, it } from 'vitest';
import { countVocabulary } from './frequency.ts';
import { countSurahs, formatSurahCounts } from './surah-counts.ts';
import type { Segment } from './parse/corpus.ts';

/**
 * The per-surah counts must agree with the whole-Quran counts the course
 * already carries, or a learner is shown two different answers to the same
 * question. These tests hold that agreement in place on synthetic rows, so
 * they run without the licensed corpus file.
 */

function seg(partial: Partial<Segment> & Pick<Segment, 'form' | 'tag'>): Segment {
  return { surah: 1, ayah: 1, word: 1, segment: 1, lemma: null, root: null, ...partial };
}

/** وَبِٱللَّهِ in one surah, then ٱللَّهُ in another. */
const SEGMENTS: Segment[] = [
  seg({ form: 'wa', tag: 'CONJ', word: 1, segment: 1 }),
  seg({ form: 'bi', tag: 'P', word: 1, segment: 2 }),
  seg({ form: '{ll~ahi', tag: 'PN', lemma: '{ll~ah', word: 1, segment: 3 }),
  seg({ form: '{ll~ahu', tag: 'PN', lemma: '{ll~ah', surah: 67, word: 1 }),
  seg({ form: 'wa', tag: 'CONJ', surah: 67, word: 2 }),
];

describe('counting a surah at a time', () => {
  it('totals every segment of each surah, naming none of them', () => {
    const { segments } = countSurahs(SEGMENTS);
    expect(segments.get(1)).toBe(3);
    expect(segments.get(67)).toBe(2);
  });

  it('counts a segment the corpus gives no form for towards its surah', () => {
    // The denominator is the surah as it is. A handful of corpus rows have
    // neither form nor lemma; leaving them out would make every surah read
    // slightly fuller than it is.
    const { segments, items } = countSurahs([seg({ form: '', tag: 'X', surah: 93 })]);
    expect(segments.get(93)).toBe(1);
    expect(items.size).toBe(0);
  });

  it('splits each item by surah and keeps the lemma together', () => {
    const { items } = countSurahs(SEGMENTS);
    expect([...items.get('lemma:{ll~ah:PN')!.entries()]).toEqual([
      [1, 1],
      [67, 1],
    ]);
    expect([...items.get('form:wa:CONJ')!.entries()]).toEqual([
      [1, 1],
      [67, 1],
    ]);
  });

  it('adds up to the same quran_count the course already carries', () => {
    const { items } = countSurahs(SEGMENTS);
    for (const entry of countVocabulary(SEGMENTS)) {
      const perSurah = [...(items.get(entry.key) ?? []).values()].reduce((a, b) => a + b, 0);
      expect(perSurah).toBe(entry.count);
    }
  });

  it('writes the source into the file, and the corpus key onto each line', () => {
    const text = formatSurahCounts(countSurahs(SEGMENTS), new Date('2026-12-09T00:00:00Z'));
    expect(text).toContain('Quranic Arabic Corpus');
    expect(text).toContain('corpus.quran.com');
    expect(text).toContain('S\t67\t2');
    // The corpus's own key, with no import version in front of it: where a
    // word occurs does not change when the course is re-keyed.
    expect(text).toContain('W\tlemma:{ll~ah:PN\t1:1,67:1');
    expect(text).not.toContain('seed-v1');
    // Nothing but counts: no Arabic text of any kind travels in this file.
    expect(/[؀-ۿ]/.test(text)).toBe(false);
  });
});
