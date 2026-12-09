import { describe, expect, it } from 'vitest';
import { freeze, settledRegions, type Frozen } from './frozen.ts';

/**
 * The point of freezing is that nothing moves afterwards, so what these tests
 * hold is mostly an absence: a word that is written down stays where it is,
 * and a word that is not written down does not shoulder its way in.
 */

const place = (key: string, number: number, journey = 1) => ({ key, number, journey });
const word = (import_key: string, region: string, sort_order: number) => ({
  import_key,
  region,
  sort_order,
});

describe('writing the path down', () => {
  it('keeps every placed word, in path order', () => {
    const frozen = freeze({
      regions: [place('sheba', 2), place('hira', 1)],
      words: [word('b', 'hira', 2), word('a', 'hira', 1), word('c', 'sheba', 3)],
    });

    expect(frozen.regions.map((region) => region.key)).toEqual(['hira', 'sheba']);
    expect(Object.keys(frozen.words)).toEqual(['a', 'b', 'c']);
    expect(frozen.words.c).toEqual({ region: 'sheba', sort_order: 3 });
  });

  it('leaves out a word that is on no part of the path', () => {
    const frozen = freeze({
      regions: [place('hira', 1)],
      words: [word('a', 'hira', 1), word('nowhere', '', 2)],
    });

    expect(Object.keys(frozen.words)).toEqual(['a']);
  });

  it('carries each place’s journey', () => {
    const frozen = freeze({ regions: [place('hira', 1, 1), place('later', 2, 2)], words: [] });
    expect(frozen.regions.map((region) => region.journey)).toEqual([1, 2]);
  });
});

describe('what counts as settled', () => {
  it('is every place the file names, and nothing else', () => {
    const frozen: Frozen = freeze({
      regions: [place('hira', 1), place('sheba', 2)],
      words: [],
    });

    const settled = settledRegions(frozen);
    expect(settled.has('hira')).toBe(true);
    expect(settled.has('sheba')).toBe(true);
    // A place added after the freeze is open: that is where new words go.
    expect(settled.has('somewhere-new')).toBe(false);
  });

  it('settles nothing when there is no file yet', () => {
    expect(settledRegions(null).size).toBe(0);
  });
});
