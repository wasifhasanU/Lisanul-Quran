import { describe, expect, it } from 'vitest';
import { freeze, FROZEN_VERSION, settledUpTo, type Frozen } from './frozen.ts';

const word = (import_key: string, sort_order: number) => ({ import_key, sort_order });

describe('freeze', () => {
  it('writes every word down against the place it is taught at', () => {
    const frozen = freeze({ words: [word('a', 2), word('b', 1), word('c', 3)] });

    expect(frozen.version).toBe(FROZEN_VERSION);
    expect(frozen.words).toEqual({ b: 1, a: 2, c: 3 });
  });

  it('writes them in path order, so the file can be read by a person', () => {
    const frozen = freeze({ words: [word('c', 3), word('a', 1), word('b', 2)] });

    expect(Object.keys(frozen.words)).toEqual(['a', 'b', 'c']);
  });

  it('says why it exists, for whoever opens it next', () => {
    const frozen = freeze({ words: [word('a', 1)] });

    expect(frozen.note).toMatch(/never changes position/);
    expect(frozen.note).toMatch(/goes on the end/);
  });
});

describe('settledUpTo', () => {
  it('is the last position the frozen path uses', () => {
    const frozen: Frozen = {
      version: FROZEN_VERSION,
      frozen_at: '2026-12-10T00:00:00.000Z',
      note: '',
      words: { a: 1, b: 7, c: 4 },
    };

    expect(settledUpTo(frozen)).toBe(7);
  });

  it('is nothing at all when no path has been settled', () => {
    expect(settledUpTo(null)).toBe(0);
  });
});
