/**
 * Spaced repetition, SM-2 style.
 *
 * Pure functions over a progress record: no clock, no storage, no randomness.
 * The caller passes `now`, which keeps this testable and keeps review
 * scheduling identical whether it runs online or offline.
 */

export const MIN_STRENGTH = 0;
export const MAX_STRENGTH = 8;

/**
 * Longest a word can be put off for. Without a cap the interval compounds on
 * every easy answer until it overflows and the due date becomes invalid — and
 * a word a learner has not seen for a year should come round again anyway.
 */
export const MAX_INTERVAL_DAYS = 365;

/** How well the learner answered. */
export type Grade = 'again' | 'hard' | 'good' | 'easy';

export interface SrsState {
  /** Box number, 0 = brand new. Doubles as the strength bar in the UI. */
  strength: number;
  /** SM-2 ease factor, scaled by 100 to stay an integer. 250 = 2.5. */
  ease: number;
  /** Days until the next review. */
  intervalDays: number;
  dueAt: string | null;
  lastSeenAt: string | null;
  correctCount: number;
  wrongCount: number;
  /** Set when the learner got it wrong recently — shown as "needs practice". */
  needsPractice: boolean;
}

export const DEFAULT_EASE = 250;
const MIN_EASE = 130;
const MAX_EASE = 350;

export function newSrsState(): SrsState {
  return {
    strength: 0,
    ease: DEFAULT_EASE,
    intervalDays: 0,
    dueAt: null,
    lastSeenAt: null,
    correctCount: 0,
    wrongCount: 0,
    needsPractice: false,
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Ease adjustment per grade, in hundredths, following SM-2's shape. */
const EASE_DELTA: Record<Grade, number> = {
  again: -20,
  hard: -15,
  good: 0,
  easy: 15,
};

/**
 * The first few intervals are fixed rather than computed, which is what makes
 * early repetitions feel reasonable instead of jumping to weeks.
 */
const FIRST_INTERVALS = [1, 3];

export function review(state: SrsState, grade: Grade, now: Date): SrsState {
  const ease = clamp(state.ease + EASE_DELTA[grade], MIN_EASE, MAX_EASE);
  const correct = grade !== 'again';

  let strength: number;
  let intervalDays: number;

  if (!correct) {
    // Wrong answers drop a box rather than resetting to zero. Losing all
    // progress on one slip is discouraging and not useful for recall.
    strength = Math.max(MIN_STRENGTH, state.strength - 1);
    intervalDays = 0;
  } else {
    strength = Math.min(MAX_STRENGTH, state.strength + 1);
    const step = strength - 1;
    intervalDays =
      step < FIRST_INTERVALS.length
        ? FIRST_INTERVALS[step]!
        : Math.round(state.intervalDays * (ease / 100) * (grade === 'hard' ? 0.7 : 1));
    if (intervalDays < 1) intervalDays = 1;
    if (intervalDays > MAX_INTERVAL_DAYS) intervalDays = MAX_INTERVAL_DAYS;
  }

  return {
    strength,
    ease,
    intervalDays,
    // An "again" comes back in the same session, so it is due immediately.
    dueAt: new Date(now.getTime() + intervalDays * DAY_MS).toISOString(),
    lastSeenAt: now.toISOString(),
    correctCount: state.correctCount + (correct ? 1 : 0),
    wrongCount: state.wrongCount + (correct ? 0 : 1),
    // Cleared only by getting it right at full confidence.
    needsPractice: correct ? (grade === 'easy' ? false : state.needsPractice) : true,
  };
}

export function isDue(state: SrsState, now: Date): boolean {
  if (state.dueAt === null) return true;
  return new Date(state.dueAt).getTime() <= now.getTime();
}

/** Due words, most overdue first, so the worst-remembered come back soonest. */
export function dueOrder<T extends { srs: SrsState }>(items: readonly T[], now: Date): T[] {
  return items
    .filter((item) => isDue(item.srs, now))
    .sort((a, b) => {
      const at = a.srs.dueAt ? new Date(a.srs.dueAt).getTime() : 0;
      const bt = b.srs.dueAt ? new Date(b.srs.dueAt).getTime() : 0;
      return at - bt || a.srs.strength - b.srs.strength;
    });
}

/** 0..1, for the strength bar. */
export function strengthFraction(state: SrsState): number {
  return clamp(state.strength / MAX_STRENGTH, 0, 1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
