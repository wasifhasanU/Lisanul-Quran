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
 * They are kept in one table, by occasion and by place, so an alem can
 * replace them later without going near the code that shows them: a region
 * with its own lines uses those, and a region without falls back to the
 * general ones. No region has its own yet, which is correct — an empty
 * table is honest, and a table full of invented local colour is not.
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
  /** He has just flown into a new place. */
  | 'region'
  /** The day's share is done and he has sat down. */
  | 'rested';

const GENERAL: Record<Occasion, readonly Line[]> = {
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
  region: [
    { en: 'A new place. Look around.', bn: 'নতুন জায়গা। চারপাশে দেখো।' },
    { en: 'We have come a long way.', bn: 'অনেকটা পথ এসেছি।' },
  ],
  rested: [
    { en: "That is today's share. Well done.", bn: 'আজকের মতো হয়ে গেছে। দারুণ।' },
    { en: 'I will wait here for tomorrow.', bn: 'আগামীকালের জন্য এখানেই থাকব।' },
  ],
};

/**
 * Lines belonging to one place, which override the general ones.
 *
 * Empty on purpose. The places are real and an alem's words about them are
 * not something this file is allowed to guess at.
 */
const BY_REGION: Readonly<Record<string, Partial<Record<Occasion, readonly Line[]>>>> = {};

/**
 * One line for the occasion.
 *
 * `turn` picks which, so the same tap twice running does not get the same
 * answer and the caller decides what counts as a new turn.
 */
export function says(
  occasion: Occasion,
  language: Language,
  { region, turn = 0 }: { region?: string; turn?: number } = {},
): string {
  const here = region ? BY_REGION[region]?.[occasion] : undefined;
  const lines = here?.length ? here : GENERAL[occasion];
  const line = lines[Math.abs(turn) % lines.length] ?? lines[0]!;
  return language === 'bn' ? line.bn : line.en;
}

/** Used by tests, and by anyone counting what an alem still has to write. */
export function lineCount(occasion: Occasion, region?: string): number {
  const here = region ? BY_REGION[region]?.[occasion] : undefined;
  return (here?.length ? here : GENERAL[occasion]).length;
}
