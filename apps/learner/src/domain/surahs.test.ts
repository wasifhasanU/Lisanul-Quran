import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import { brightest, corpusKey, lightSurahs, parseSurahCounts } from './surahs.ts';

/**
 * Lighting the surahs up.
 *
 * The thing to hold in place is that the figure is never flattering: a word
 * the counts file does not know is reported, not estimated, and no surah can
 * read as more than itself. The second is that it agrees with the whole-Quran
 * meter, because they are the same count asked twice.
 */

function word(overrides: Partial<LearnerWord> & { id: string }): LearnerWord {
  return { ...FIXTURE_WORDS[0]!, examples: [], sources: {}, ...overrides };
}

const seed = (key: string) => ({ import_key: `seed-v1:${key}` });

const FILE = [
  '# a comment, and a blank line follow',
  '',
  'S\t1\t10',
  'S\t67\t100',
  'W\tlemma:{ll~ah:PN\t1:4,67:6',
  'W\tform:wa:CONJ\t67:30',
  'W\tlemma:rab~:N\t1:2',
].join('\n');

const COUNTS = parseSurahCounts(FILE);

describe('reading the counts file', () => {
  it('reads the surahs and the items, ignoring comments and blank lines', () => {
    expect(COUNTS.segments.get(67)).toBe(100);
    expect([...COUNTS.items.get('lemma:{ll~ah:PN')!.entries()]).toEqual([
      [1, 4],
      [67, 6],
    ]);
  });

  it('finds a word’s corpus key under the import version it was keyed with', () => {
    expect(corpusKey(word({ id: 'a', sources: seed('lemma:rab~:N') }))).toBe('lemma:rab~:N');
    expect(corpusKey(word({ id: 'b', sources: { import_key: 'seed-v9:form:wa:CONJ' } }))).toBe(
      'form:wa:CONJ',
    );
  });

  it('has no key for a word an expert wrote by hand', () => {
    expect(corpusKey(word({ id: 'a', sources: {} }))).toBeNull();
    expect(corpusKey(word({ id: 'b', sources: { import_key: '  ' } }))).toBeNull();
  });
});

describe('how much of a surah is understood', () => {
  it('counts every occurrence of every word met', () => {
    const { surahs } = lightSurahs(
      [
        word({ id: 'allah', sources: seed('lemma:{ll~ah:PN') }),
        word({ id: 'wa', sources: seed('form:wa:CONJ') }),
      ],
      COUNTS,
    );
    const mulk = surahs.find((one) => one.number === 67)!;
    expect(mulk.covered).toBe(36);
    expect(mulk.percent).toBe(36);
    expect(surahs.find((one) => one.number === 1)!.covered).toBe(4);
  });

  it('lists every surah of the Quran, in order, even the untouched ones', () => {
    const { surahs } = lightSurahs([], COUNTS);
    expect(surahs.map((one) => one.number)).toEqual([1, 67]);
    expect(surahs.every((one) => one.covered === 0 && one.percent === 0)).toBe(true);
  });

  it('counts one corpus item once, however many course words carry it', () => {
    // Two cards for the same item would otherwise light a surah twice over.
    const { surahs } = lightSurahs(
      [
        word({ id: 'one', sources: seed('form:wa:CONJ') }),
        word({ id: 'two', sources: seed('form:wa:CONJ') }),
      ],
      COUNTS,
    );
    expect(surahs.find((one) => one.number === 67)!.covered).toBe(30);
  });

  it('reports a word it knows nothing about rather than guessing at it', () => {
    const { surahs, unknown } = lightSurahs(
      [
        word({ id: 'handwritten', sources: {} }),
        word({ id: 'not-in-file', sources: seed('lemma:nowhere:N') }),
        word({ id: 'known', sources: seed('lemma:rab~:N') }),
      ],
      COUNTS,
    );
    expect(unknown).toBe(2);
    expect(surahs.find((one) => one.number === 1)!.covered).toBe(2);
  });

  it('never lets a surah read as more than the whole of itself', () => {
    const odd = parseSurahCounts(['S\t1\t3', 'W\tlemma:x:N\t1:99'].join('\n'));
    const { surahs } = lightSurahs([word({ id: 'x', sources: seed('lemma:x:N') })], odd);
    expect(surahs[0]!.covered).toBe(3);
    expect(surahs[0]!.fraction).toBe(1);
  });
});

describe('the one worth saying out loud', () => {
  it('is the surah the most of which is understood', () => {
    const { surahs } = lightSurahs([word({ id: 'rab', sources: seed('lemma:rab~:N') })], COUNTS);
    expect(brightest(surahs)!.number).toBe(1);
  });

  it('is nobody while nothing is understood', () => {
    expect(brightest(lightSurahs([], COUNTS).surahs)).toBeNull();
  });

  it('breaks a tie towards the surah short enough to go and read', () => {
    const even = parseSurahCounts(
      ['S\t2\t100', 'S\t112\t10', 'W\ta\t2:50', 'W\tb\t112:5'].join('\n'),
    );
    const { surahs } = lightSurahs(
      [word({ id: 'a', sources: seed('a') }), word({ id: 'b', sources: seed('b') })],
      even,
    );
    expect(brightest(surahs)!.number).toBe(112);
  });
});
