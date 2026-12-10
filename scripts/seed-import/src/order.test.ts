import { describe, expect, it } from 'vitest';
import { interleave, learningOrder, type Orderable } from './order.ts';

const word = (
  import_key: string,
  word_type: string,
  quran_count: number,
  sort_order = 0,
): Orderable => ({ import_key, word_type, quran_count, sort_order });

describe('learningOrder', () => {
  it('teaches the commonest word of each kind first', () => {
    const order = learningOrder([
      word('rare-noun', 'noun', 10),
      word('common-noun', 'noun', 900),
      word('rare-particle', 'particle', 20),
      word('common-particle', 'particle', 2000),
    ]);

    expect(order.indexOf(order.find((w) => w.import_key === 'common-noun')!)).toBeLessThan(
      order.indexOf(order.find((w) => w.import_key === 'rare-noun')!),
    );
    expect(order.indexOf(order.find((w) => w.import_key === 'common-particle')!)).toBeLessThan(
      order.indexOf(order.find((w) => w.import_key === 'rare-particle')!),
    );
  });

  it('never leaves a long run of one kind of word, which pure frequency would', () => {
    // Particles are the commonest words in the Quran by a long way: on count
    // alone the first dozen lessons would be nothing else.
    const words = [
      ...Array.from({ length: 20 }, (_, i) => word(`p${i}`, 'particle', 5000 - i)),
      ...Array.from({ length: 20 }, (_, i) => word(`n${i}`, 'noun', 500 - i)),
      ...Array.from({ length: 20 }, (_, i) => word(`v${i}`, 'verb', 100 - i)),
    ];

    const kinds = learningOrder(words).map((w) => w.word_type);
    let run = 1;
    let longest = 1;
    for (let at = 1; at < kinds.length; at++) {
      run = kinds[at] === kinds[at - 1] ? run + 1 : 1;
      longest = Math.max(longest, run);
    }

    expect(longest).toBeLessThanOrEqual(2);
  });

  it('keeps every word, counting pronouns with particles and "other" with nouns', () => {
    const words = [
      word('a', 'particle', 10),
      word('b', 'pronoun', 9),
      word('c', 'noun', 8),
      word('d', 'other', 7),
      word('e', 'verb', 6),
    ];

    expect(learningOrder(words).map((w) => w.import_key).sort()).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ]);
  });

  it('settles a tie by where the word already stood, so the order is stable', () => {
    const order = learningOrder([
      word('second', 'noun', 100, 2),
      word('first', 'noun', 100, 1),
    ]);

    expect(order.map((w) => w.import_key)).toEqual(['first', 'second']);
  });
});

describe('interleave', () => {
  it('runs the streams out together rather than one after another', () => {
    const merged = interleave([
      ['a1', 'a2', 'a3', 'a4'],
      ['b1', 'b2'],
    ]);

    expect(merged).toHaveLength(6);
    // b2, the last of the short stream, is not left to the very end.
    expect(merged.indexOf('b2')).toBeLessThan(merged.length - 1);
  });

  it('keeps each stream in its own order', () => {
    const merged = interleave([
      ['a1', 'a2', 'a3'],
      ['b1', 'b2', 'b3'],
    ]);

    expect(merged.filter((x) => x.startsWith('a'))).toEqual(['a1', 'a2', 'a3']);
    expect(merged.filter((x) => x.startsWith('b'))).toEqual(['b1', 'b2', 'b3']);
  });

  it('copes with an empty stream', () => {
    expect(interleave([['a'], [], ['b']])).toHaveLength(2);
  });
});
