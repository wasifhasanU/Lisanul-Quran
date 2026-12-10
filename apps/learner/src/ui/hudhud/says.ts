import type { Language } from '../../data/types.ts';

/**
 * What Hudhud says on the path.
 *
 * These are placeholders, and deliberately plain ones. Nothing here is
 * Quranic and nothing here ever will be: he does not quote, translate,
 * gloss or name a word. Anything a learner reads that belongs to the Quran
 * comes from the database, written by the people in the portal, and if a
 * line of his ever needs an Arabic word in it, that word is passed in from
 * a published record rather than typed here.
 *
 * They are kept in one table, by occasion, so an alem can replace them later
 * without going near the code that shows them. They are general on purpose —
 * encouragement, and nothing that claims to know where the learner is or what
 * the words ahead of them mean.
 */

export interface Line {
  readonly en: string;
  readonly bn: string;
}

export type Occasion =
  /** He has just walked up to the next lesson. */
  | 'arrive'
  /** Tapped, and pleased about it. */
  | 'poke'
  /** A lesson that is not open yet. */
  | 'locked'
  /** A milestone reached: every tenth lesson. */
  | 'milestone'
  /** The day's share is done and he has sat down. */
  | 'rested';

const LINES: Record<Occasion, readonly Line[]> = {
  arrive: [
    { en: 'Here we are. Ready?', bn: 'এই তো এসে গেছি। প্রস্তুত?' },
    { en: 'Next one is right here.', bn: 'পরেরটা ঠিক এখানেই।' },
    { en: 'Come on, this way.', bn: 'চলো, এই দিকে।' },
  ],
  poke: [
    { en: 'Oh! Hello.', bn: 'আরে! সালাম।' },
    { en: 'That tickles.', bn: 'সুড়সুড়ি লাগে!' },
    { en: 'I am right behind you.', bn: 'আমি তোমার সঙ্গেই আছি।' },
  ],
  locked: [{ en: 'Not yet — finish this one first!', bn: 'এখনো নয় — আগে এটা শেষ করো!' }],
  milestone: [
    { en: 'Look how far you have come.', bn: 'দেখো কতটা পথ এসেছ।' },
    { en: 'A good stretch behind us now.', bn: 'বেশ খানিকটা পথ পেরিয়ে এসেছি।' },
  ],
  rested: [
    { en: "That is today's share. Well done.", bn: 'আজকের মতো হয়ে গেছে। দারুণ।' },
    { en: 'I will wait here for tomorrow.', bn: 'আগামীকালের জন্য এখানেই থাকব।' },
  ],
};

/**
 * One line for the occasion.
 *
 * `turn` picks which, so the same tap twice running does not get the same
 * answer and the caller decides what counts as a new turn.
 */
export function says(
  occasion: Occasion,
  language: Language,
  { turn = 0 }: { turn?: number } = {},
): string {
  const lines = LINES[occasion];
  const line = lines[Math.abs(turn) % lines.length] ?? lines[0]!;
  return language === 'bn' ? line.bn : line.en;
}

/** Used by tests, and by anyone counting what an alem still has to write. */
export function lineCount(occasion: Occasion): number {
  return LINES[occasion].length;
}
