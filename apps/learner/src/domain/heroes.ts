import type { Hero, HeroTrait } from '@lisanul/shared';
import type { MetHero } from '../store/db.ts';
import { daysBetween, toLocalDate, type StreakState } from './streak.ts';
import type { LessonScore } from './xp.ts';

/**
 * "You remind me of…"
 *
 * Now and then — rarely, which is the whole point — Hudhud tells a learner
 * that what they have just done reminds him of someone. Imam Bukhari's
 * travelling, say, or someone who came back after a long time away.
 *
 * Nothing here writes a word about any of those people. This file decides
 * only *when* a moment is worth marking and *which kind* of person it calls
 * for; who that person is, and everything said about them, is written by an
 * expert in the portal and published (spec 3.6, and CLAUDE.md rule 1). With
 * nothing published, nothing is ever shown — and that is not an error.
 */

/** What the learner has just done, in the terms a trait can be read from. */
export interface Moment {
  streak: number;
  /** Lessons finished with nothing missed, one after another. */
  perfectRun: number;
  /** True when the streak that broke was just brought back with a feather. */
  cameBack: boolean;
  /** The lesson just finished, when one was. */
  score?: LessonScore;
}

/** A week in a row, and every week after it. */
export const DAYS_PER_CONSISTENCY = 7;
/** Lessons in a row with nothing missed. */
export const PERFECT_RUN = 5;
/** Answers missed in one lesson and finished anyway. */
export const WRONG_AND_FINISHED = 5;
/** How long before a learner may be told about anyone again. */
export const DAYS_BETWEEN_HEROES = 7;

/**
 * Which kind of person this moment calls for, or null — which is nearly
 * always, and is what keeps it worth something.
 */
export function traitFor(moment: Moment): HeroTrait | null {
  // Coming back after being away is the one worth marking first: it is the
  // moment a learner is most likely to leave for good.
  if (moment.cameBack) return 'returning';
  if (moment.streak > 0 && moment.streak % DAYS_PER_CONSISTENCY === 0) return 'consistency';
  if (moment.perfectRun > 0 && moment.perfectRun % PERFECT_RUN === 0) return 'learning';
  // Finishing a lesson that went badly is its own kind of patience.
  if (moment.score && moment.score.wrong >= WRONG_AND_FINISHED) return 'patience';
  return null;
}

/**
 * Who to tell them about: someone of the right kind they have not met.
 *
 * A pool per trait is what stops a name repeating; when the pool runs out,
 * the one met longest ago comes round again rather than nobody at all.
 */
export function pickHero(
  heroes: readonly Hero[],
  trait: HeroTrait,
  met: readonly MetHero[],
): Hero | null {
  const pool = heroes.filter((hero) => hero.trait === trait);
  if (pool.length === 0) return null;

  const metBySlug = new Map(met.map((one) => [one.slug, one]));
  const unmet = pool.filter((hero) => !metBySlug.has(hero.slug));
  if (unmet.length > 0) return unmet[0] ?? null;

  return (
    [...pool].sort((a, b) => {
      const left = metBySlug.get(a.slug)?.metAt ?? '';
      const right = metBySlug.get(b.slug)?.metAt ?? '';
      return left.localeCompare(right);
    })[0] ?? null
  );
}

/**
 * Whether a learner may be told about anyone at all today.
 *
 * Rare by construction: once a week at the very most, however many moments
 * they have. A thing that happens every day is not a thing worth telling.
 */
export function mayMeetSomeone(met: readonly MetHero[], now: Date): boolean {
  const last = [...met].sort((a, b) => b.metAt.localeCompare(a.metAt))[0];
  if (!last) return true;
  return daysBetween(last.metAt.slice(0, 10), toLocalDate(now)) >= DAYS_BETWEEN_HEROES;
}

/**
 * The whole decision: who, if anyone, this moment calls for.
 *
 * Null nearly always, and null for certain while nothing has been published.
 */
export function heroForMoment(
  moment: Moment,
  heroes: readonly Hero[],
  met: readonly MetHero[],
  now: Date,
): Hero | null {
  if (!mayMeetSomeone(met, now)) return null;
  const trait = traitFor(moment);
  if (!trait) return null;
  return pickHero(heroes, trait, met);
}

/** The run of perfect lessons after this one. */
export function perfectRunAfter(run: number, score: LessonScore): number {
  return score.wrong === 0 ? run + 1 : 0;
}

/**
 * Whether this is someone coming back after being away.
 *
 * Two ways it can be true, and both count: the streak was brought back with a
 * feather, or the learner simply turned up again after missing days, which is
 * the moment `recordActivity` opens a lapse. Coming back is the thing being
 * marked, not the streak being saved.
 */
export function cameBack(before: StreakState, after: StreakState): boolean {
  if (after.restored > before.restored) return true;
  return after.lapse !== null && before.lapse === null;
}
