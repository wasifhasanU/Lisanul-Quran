import { describe, expect, it } from 'vitest';
import type { Region } from '@lisanul/shared/regions';
import {
  anchorsFirst,
  anchorWords,
  blockSizes,
  fitRegions,
  interleave,
  learningOrder,
  openingWords,
  placesPerWord,
  type Placeable,
} from './journey.ts';
import type { Entry } from './frequency.ts';

const region = (key: string, surah: number, first: number, last = first): Region => ({
  key,
  journey: 1,
  number: 1,
  name_en: key,
  name_bn: key,
  about_en: '',
  about_bn: '',
  anchors: [{ surah, first, last }],
  theme: { glow: '#000', ground: '#000', accent: '#000' },
});

const entry = (key: string, at: Array<[number, number]>, count = at.length): Entry => ({
  key,
  kind: 'lemma',
  buckwalter: key,
  tag: 'N',
  wordType: 'noun',
  root: null,
  count,
  occurrences: at.map(([surah, ayah]) => ({ surah, ayah, word: 1, isWholeWord: true })),
  everWholeWord: true,
});

const word = (
  import_key: string,
  quran_count: number,
  word_type = 'noun',
  sort_order = 0,
): Placeable => ({ import_key, quran_count, word_type, sort_order });

describe('anchorWords', () => {
  it('finds the words a region’s anchor ayahs hold, by import key', () => {
    const anchors = anchorWords(
      [
        entry('a', [[96, 1]]),
        entry('b', [[2, 255]]),
        entry('c', [
          [96, 3],
          [9, 40],
        ]),
      ],
      'seed-v1',
      [region('hira', 96, 1, 5), region('thawr', 9, 40)],
    );

    expect(anchors.get('hira')).toEqual(new Set(['seed-v1:a', 'seed-v1:c']));
    expect(anchors.get('thawr')).toEqual(new Set(['seed-v1:c']));
  });

  it('counts a word that is only part of a written word: جَبَل is in وَٱلْجِبَالَ', () => {
    const inside: Entry = { ...entry('jabal', [[96, 1]]), everWholeWord: false };
    inside.occurrences[0]!.isWholeWord = false;

    const anchors = anchorWords([inside], 'seed-v1', [region('hira', 96, 1, 5)]);
    expect(anchors.get('hira')).toEqual(new Set(['seed-v1:jabal']));
  });

  it('leaves out a region whose ayahs hold none of them', () => {
    const anchors = anchorWords([entry('a', [[1, 1]])], 'seed-v1', [region('thawr', 9, 40)]);
    expect(anchors.has('thawr')).toBe(false);
  });
});

describe('placesPerWord', () => {
  it('counts how many places a word belongs to', () => {
    const anchors = new Map([
      ['hira', new Set(['allah', 'qalam'])],
      ['thawr', new Set(['allah'])],
      ['nile', new Set(['allah'])],
    ]);
    const places = placesPerWord(anchors);
    expect(places.get('allah')).toBe(3);
    expect(places.get('qalam')).toBe(1);
  });
});

describe('openingWords', () => {
  const anchors = new Map([
    ['hira', new Set(['allah', 'qalam', 'alaq'])],
    ['thawr', new Set(['allah', 'ghar'])],
  ]);
  const places = placesPerWord(anchors);
  const candidates = [word('allah', 2800), word('qalam', 4), word('alaq', 6), word('ghar', 3)];

  it('prefers the words particular to the place over the common ones', () => {
    const lesson = openingWords('hira', anchors, places, candidates, new Set(), 2);
    // ٱللَّه stands in both places and so says nothing about either; عَلَق and
    // قَلَم belong to Hira alone, and the commoner of the two comes first.
    expect(lesson.map((w) => w.import_key)).toEqual(['alaq', 'qalam']);
  });

  it('takes a word no earlier place has claimed', () => {
    const lesson = openingWords('thawr', anchors, places, candidates, new Set(['ghar']), 2);
    expect(lesson.map((w) => w.import_key)).toEqual(['allah']);
  });

  it('gives nothing for a place whose ayahs hold no candidate', () => {
    expect(openingWords('nowhere', anchors, places, candidates, new Set(), 5)).toEqual([]);
  });
});

describe('learningOrder', () => {
  it('puts the openers first, in the order given', () => {
    const allah = word('allah', 2800);
    const rabb = word('rabb', 970);
    const order = learningOrder([word('min', 3200, 'particle'), allah, rabb], [allah, rabb]);
    expect(order.slice(0, 2)).toEqual([allah, rabb]);
  });

  it('never leaves five particles in a row', () => {
    const words = [
      ...Array.from({ length: 10 }, (_, i) => word(`p${i}`, 1000 - i, 'particle')),
      ...Array.from({ length: 10 }, (_, i) => word(`n${i}`, 500 - i, 'noun')),
      ...Array.from({ length: 10 }, (_, i) => word(`v${i}`, 300 - i, 'verb')),
    ];
    const order = learningOrder(words, []);
    expect(order).toHaveLength(30);

    for (let start = 0; start + 5 <= order.length; start += 5) {
      const lesson = order.slice(start, start + 5);
      expect(lesson.every((w) => w.word_type === 'particle')).toBe(false);
    }
  });

  it('keeps each kind of word in frequency order', () => {
    const words = [
      word('n-rare', 10, 'noun'),
      word('n-common', 900, 'noun'),
      word('p', 500, 'particle'),
    ];
    const order = learningOrder(words, []).filter((w) => w.word_type === 'noun');
    expect(order.map((w) => w.import_key)).toEqual(['n-common', 'n-rare']);
  });
});

describe('interleave', () => {
  it('runs the streams out together rather than one after another', () => {
    const merged = interleave([
      ['a1', 'a2'],
      ['b1', 'b2', 'b3', 'b4'],
    ]);
    expect(merged).toEqual(['a1', 'b1', 'b2', 'a2', 'b3', 'b4']);
  });

  it('drops nothing and invents nothing', () => {
    const merged = interleave([['a'], [], ['b', 'c']]);
    expect([...merged].sort()).toEqual(['a', 'b', 'c']);
  });
});

describe('blockSizes', () => {
  it('cuts the path into whole lessons', () => {
    const sizes = blockSizes(430, 14, 5);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(430);
    for (const size of sizes) expect(size % 5).toBe(0);
    // The longer stretches come first.
    expect(sizes[0]).toBeGreaterThanOrEqual(sizes.at(-1)!);
  });

  it('keeps a part lesson at the end rather than dropping its words', () => {
    const sizes = blockSizes(23, 2, 5);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(23);
  });

  it('has nothing to say about no regions', () => {
    expect(blockSizes(100, 0, 5)).toEqual([]);
  });
});

describe('fitRegions', () => {
  const regions = [region('hira', 96, 1, 5), region('thawr', 9, 40), region('nile', 28, 7)];

  it('gives every block exactly one place, and every place one block', () => {
    const blocks = [[word('a', 10)], [word('b', 10)], [word('c', 10)]];
    const fits = fitRegions(blocks, new Map(), regions);
    expect(fits.map((f) => f.block)).toEqual([0, 1, 2]);
    expect(new Set(fits.map((f) => f.regionKey)).size).toBe(3);
  });

  it('matches a place to the stretch that teaches its words', () => {
    const blocks = [[word('a', 10)], [word('ghar', 3)], [word('yamm', 2)]];
    const anchors = new Map([
      ['thawr', new Set(['ghar'])],
      ['nile', new Set(['yamm'])],
    ]);
    const fits = fitRegions(blocks, anchors, regions);
    expect(fits.find((f) => f.block === 1)!.regionKey).toBe('thawr');
    expect(fits.find((f) => f.block === 2)!.regionKey).toBe('nile');
  });

  it('keeps a pinned place on its block whatever the words say', () => {
    const blocks = [[word('ghar', 3)], [word('a', 10)], [word('b', 10)]];
    const anchors = new Map([['thawr', new Set(['ghar'])]]);
    const fits = fitRegions(blocks, anchors, regions, new Map([[0, 'hira']]));
    expect(fits.find((f) => f.block === 0)!.regionKey).toBe('hira');
  });

  it('is not won by a place simply for naming more words', () => {
    // One place holds many words that every place holds; the other holds a
    // single word of its own. The particular word should decide.
    const shared = Array.from({ length: 20 }, (_, i) => word(`s${i}`, 100));
    const blocks = [[...shared], [word('ghar', 3)], [word('x', 1)]];
    const anchors = new Map([
      ['nile', new Set([...shared.map((w) => w.import_key), 'ghar'])],
      ['thawr', new Set(['ghar'])],
    ]);
    const fits = fitRegions(blocks, anchors, regions);
    expect(fits.find((f) => f.regionKey === 'thawr')!.block).toBe(1);
    expect(fits.find((f) => f.regionKey === 'nile')!.block).toBe(0);
  });

  it('is the same on every run', () => {
    const blocks = [[word('a', 10)], [word('b', 10)], [word('c', 10)]];
    const once = fitRegions(blocks, new Map(), regions).map((f) => f.regionKey);
    const twice = fitRegions(blocks, new Map(), regions).map((f) => f.regionKey);
    expect(once).toEqual(twice);
  });
});

describe('anchorsFirst', () => {
  it('brings the place’s own words to the front, keeping their order', () => {
    const block = [word('a', 9), word('ghar', 3), word('b', 8), word('sahib', 2)];
    const sorted = anchorsFirst(block, new Set(['ghar', 'sahib']));
    expect(sorted.map((w) => w.import_key)).toEqual(['ghar', 'sahib', 'a', 'b']);
  });

  it('leaves a word that must stay first where it is', () => {
    const block = [word('qara', 16), word('a', 9), word('ghar', 3)];
    const sorted = anchorsFirst(block, new Set(['ghar']), new Set(['qara']));
    expect(sorted.map((w) => w.import_key)).toEqual(['qara', 'ghar', 'a']);
  });
});
