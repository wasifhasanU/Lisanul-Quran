/**
 * Streaks, with freezes.
 *
 * The rule the product cares about: never shame the user. A missed day spends
 * a freeze if one is available, and the streak survives. Freezes are earned one
 * per seven consecutive days.
 */

export interface StreakState {
  current: number;
  longest: number;
  freezes: number;
  /** Local calendar date, YYYY-MM-DD. */
  lastActiveDate: string | null;
  /** Days covered by a freeze, so the UI can say so gently if it wants to. */
  freezesUsed: number;
}

export const MAX_FREEZES = 3;
export const DAYS_PER_FREEZE = 7;

export function newStreakState(): StreakState {
  return { current: 0, longest: 0, freezes: 0, lastActiveDate: null, freezesUsed: 0 };
}

/** Local calendar date for a Date, not UTC — streaks follow the user's day. */
export function toLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysBetween(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00`);
  const b = Date.parse(`${to}T00:00:00`);
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

/**
 * Records activity for `now`'s local day.
 *
 * Same day      -> nothing changes.
 * Next day      -> streak grows.
 * A gap         -> freezes cover the missed days if there are enough; otherwise
 *                  the streak restarts at 1. It never drops to zero on a day
 *                  the user actually showed up.
 */
export function recordActivity(state: StreakState, now: Date): StreakState {
  const today = toLocalDate(now);

  if (state.lastActiveDate === null) {
    return earnFreezes({
      ...state,
      current: 1,
      longest: Math.max(state.longest, 1),
      lastActiveDate: today,
    });
  }

  const gap = daysBetween(state.lastActiveDate, today);

  if (gap <= 0) return state; // already counted today
  if (gap === 1) {
    const current = state.current + 1;
    return earnFreezes({
      ...state,
      current,
      longest: Math.max(state.longest, current),
      lastActiveDate: today,
    });
  }

  const missed = gap - 1;
  if (missed <= state.freezes) {
    const current = state.current + 1;
    return earnFreezes({
      ...state,
      current,
      longest: Math.max(state.longest, current),
      freezes: state.freezes - missed,
      freezesUsed: state.freezesUsed + missed,
      lastActiveDate: today,
    });
  }

  // Out of freezes. Today still counts as day one — the user is here.
  return {
    ...state,
    current: 1,
    longest: Math.max(state.longest, 1),
    freezes: 0,
    lastActiveDate: today,
  };
}

/** One freeze per completed week of streak, capped. */
function earnFreezes(state: StreakState): StreakState {
  const earned = Math.floor(state.current / DAYS_PER_FREEZE);
  const alreadyEarned = Math.floor((state.current - 1) / DAYS_PER_FREEZE);
  if (earned <= alreadyEarned) return state;
  return { ...state, freezes: Math.min(MAX_FREEZES, state.freezes + 1) };
}

/**
 * What the streak looks like *today* without recording activity — so the home
 * screen can show an accurate number before the user does anything.
 */
export function displayedStreak(state: StreakState, now: Date): number {
  if (state.lastActiveDate === null) return 0;
  const gap = daysBetween(state.lastActiveDate, toLocalDate(now));
  if (gap <= 0) return state.current;
  const missed = gap - 1;
  if (missed <= state.freezes) return state.current;
  return 0;
}

export function isActiveToday(state: StreakState, now: Date): boolean {
  return state.lastActiveDate === toLocalDate(now);
}
