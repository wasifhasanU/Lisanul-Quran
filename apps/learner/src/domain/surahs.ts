import type { LearnerWord } from '../data/types.ts';

/**
 * The surahs lighting up (spec 3.8), which is the first gamification
 * principle made concrete: progress shown as understanding, not as activity —
 * "you now understand 41% of the words in Al-Mulk" (spec 2.1).
 *
 * The figures come from `data/quran-surah-counts.txt`, counted from the
 * Quranic Arabic Corpus by `scripts/seed-import` ("pnpm surahs"). Nothing is
 * computed from the text of the Quran here and nothing is estimated: a word
 * the file does not know contributes zero and is reported as unknown, so a
 * surah reads emptier than it is rather than fuller (CLAUDE.md rule 1).
 *
 * The file is loaded on demand, not at startup — it is a quarter of a megabyte
 * and only this one screen needs it. It is part of the build, so the service
 * worker precaches it and it opens offline like everything else (rule 5).
 */

export interface SurahCounts {
  /** Morphological segments in each surah: the denominators. */
  readonly segments: ReadonlyMap<number, number>;
  /** Per corpus item, how many segments it accounts for in each surah. */
  readonly items: ReadonlyMap<string, ReadonlyMap<number, number>>;
}

export const NO_COUNTS: SurahCounts = { segments: new Map(), items: new Map() };

/**
 * The corpus's identity for a word, as the import recorded it.
 *
 * `words.sources.import_key` is `<import version>:<corpus key>`; the counts
 * file is keyed by the corpus key alone, because re-keying the course does not
 * move a word around the Quran. A word an expert wrote by hand has no import
 * key at all, and so has no counts — which is the honest answer, not a guess.
 */
export function corpusKey(word: LearnerWord): string | null {
  const recorded = word.sources?.['import_key'];
  if (typeof recorded !== 'string' || recorded.trim() === '') return null;
  return recorded.replace(/^seed-v\d+:/, '');
}

export function parseSurahCounts(text: string): SurahCounts {
  const segments = new Map<number, number>();
  const items = new Map<string, ReadonlyMap<number, number>>();

  for (const line of text.split('\n')) {
    if (line === '' || line.startsWith('#')) continue;
    const [kind, left, right] = line.split('\t');

    if (kind === 'S' && left && right) {
      segments.set(Number(left), Number(right));
      continue;
    }

    if (kind === 'W' && left && right) {
      const where = new Map<number, number>();
      for (const pair of right.split(',')) {
        const [surah, count] = pair.split(':');
        if (surah && count) where.set(Number(surah), Number(count));
      }
      items.set(left, where);
    }
  }

  return { segments, items };
}

export interface SurahLight {
  number: number;
  /** Segments of this surah accounted for by words the learner has met. */
  covered: number;
  total: number;
  /** 0..1. */
  fraction: number;
  /** Rounded whole percent, for display. */
  percent: number;
}

export interface SurahLights {
  /** Every surah of the Quran, in order. */
  surahs: SurahLight[];
  /** How many learned words the counts file knows nothing about. */
  unknown: number;
}

/**
 * How much of each surah the words a learner has met account for.
 *
 * Counted by occurrence, exactly as the whole-Quran meter is: a learner who
 * knows ٱللَّه knows it everywhere it stands. Two course words that are the same
 * corpus item are counted once, so a duplicate in the course cannot push a
 * surah past itself.
 */
export function lightSurahs(learned: readonly LearnerWord[], counts: SurahCounts): SurahLights {
  const seen = new Set<string>();
  let unknown = 0;

  for (const word of learned) {
    const key = corpusKey(word);
    if (key === null || !counts.items.has(key)) {
      unknown += 1;
      continue;
    }
    seen.add(key);
  }

  const covered = new Map<number, number>();
  for (const key of seen) {
    for (const [surah, count] of counts.items.get(key)!) {
      covered.set(surah, (covered.get(surah) ?? 0) + count);
    }
  }

  const surahs = [...counts.segments.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([number, total]) => {
      const got = Math.min(covered.get(number) ?? 0, total);
      const fraction = total > 0 ? got / total : 0;
      return {
        number,
        covered: got,
        total,
        fraction,
        percent: Math.round(fraction * 100),
      };
    });

  return { surahs, unknown };
}

/**
 * The surah the learner understands most of — the one worth saying out loud.
 *
 * Ties go to the shorter surah, which is the one a learner can actually go and
 * read. Nothing is returned while nothing is covered: there is no "0% of
 * Al-Fatihah" worth putting in front of anybody.
 */
export function brightest(surahs: readonly SurahLight[]): SurahLight | null {
  let best: SurahLight | null = null;
  for (const surah of surahs) {
    if (surah.covered === 0) continue;
    if (
      !best ||
      surah.fraction > best.fraction ||
      (surah.fraction === best.fraction && surah.total < best.total)
    ) {
      best = surah;
    }
  }
  return best;
}

let loading: Promise<SurahCounts> | null = null;

/** Loads the counts file once per session, and never at startup. */
export function loadSurahCounts(): Promise<SurahCounts> {
  loading ??= import('../data/quran-surah-counts.txt?raw')
    .then((module) => parseSurahCounts(module.default))
    // A missing or unreadable file leaves the screen empty and saying so,
    // rather than showing figures made up to fill it.
    .catch(() => NO_COUNTS);
  return loading;
}
