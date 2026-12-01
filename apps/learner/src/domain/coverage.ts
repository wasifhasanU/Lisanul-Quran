/**
 * "Quran coverage": how much of the Quran's running text the learned words
 * account for.
 *
 * Every occurrence of a learned word counts, which is why a handful of very
 * common words covers a surprising share of the text — the fact that makes
 * frequency-ordered learning worth doing.
 */

/**
 * The denominator for coverage: the total number of morphological segments in
 * the Quran.
 *
 * Source: The Quranic Arabic Corpus morphology, version 0.4
 * (https://corpus.quran.com) — the same file `words.quran_count` is counted
 * from, which is the whole point of using it.
 *
 * It must be counted the same way as the numerator. `quran_count` counts
 * SEGMENTS, because attached prefixes like وَ and بِ are vocabulary in their
 * own right and are counted separately. Dividing those segment counts by the
 * commonly quoted figure of 77,430 *words* mixes two different units and
 * overstates coverage — the first version of this did exactly that and
 * produced 108.6% for the first hundred words.
 *
 * So: 128,219 segments, from corpus v0.4. If `quran_count` ever changes to
 * count whole words instead, this must change with it.
 */
export const TOTAL_QURAN_SEGMENTS = 128_219;

/**
 * The Quran's word count, for display only — never as the denominator above.
 * Source: The Quranic Arabic Corpus, which reports 77,430 words. Published
 * counts differ by counting method (whether attached prefixes, the basmala and
 * the disconnected letters count as separate words).
 */
export const TOTAL_QURAN_WORDS = 77_430;

export interface CoverageInput {
  /** quran_count for each learned word. Null counts as zero, never guessed. */
  readonly counts: readonly (number | null)[];
}

export interface Coverage {
  /** Sum of occurrences covered. */
  covered: number;
  total: number;
  /** 0..1. */
  fraction: number;
  /** Rounded percentage for display. */
  percent: number;
  /** True when some learned words have no occurrence count recorded. */
  incomplete: boolean;
}

export function computeCoverage({ counts }: CoverageInput): Coverage {
  const covered = counts.reduce<number>((sum, count) => sum + (count ?? 0), 0);
  const fraction = Math.min(1, covered / TOTAL_QURAN_SEGMENTS);
  return {
    covered,
    total: TOTAL_QURAN_SEGMENTS,
    fraction,
    percent: Math.round(fraction * 1000) / 10,
    // Words whose count an expert has not supplied are excluded rather than
    // estimated, so the meter reads low rather than wrong.
    incomplete: counts.some((count) => count === null),
  };
}
