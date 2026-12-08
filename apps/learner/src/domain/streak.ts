/**
 * The streak, and Hudhud's feathers.
 *
 * One lesson a day keeps it. That is the whole rule.
 *
 * What happens when a day is missed is the part worth being careful about. A
 * streak that silently survives teaches a learner that the number means
 * nothing; a streak that is simply gone punishes illness, travel and a week
 * that got away from someone. So it breaks honestly — and then it waits.
 *
 * A **Hudhud feather** brings a broken streak back. One feather covers a
 * whole gap of up to a week, so one bad fortnight costs one feather rather
 * than seven. There are at most three, they are only ever earned — finishing
 * a place on the journey, or seven days in a row — and there is no way to buy
 * one anywhere in this app, by design (spec 3.7, and 2.6: never
 * pay-to-protect-streak). The chance to use one lasts a few days after coming
 * back and then passes, quietly.
 *
 * Nothing here ever nags. The app sends no notifications at all, so there is
 * no such thing as a guilt notification; the restore is offered once on the
 * path, in plain words, and spending a feather is always the learner's choice.
 */

export interface StreakState {
  current: number;
  longest: number;
  /** Hudhud feathers in hand. Earned only — never bought, never bestowed. */
  feathers: number;
  /** Local calendar date, YYYY-MM-DD. */
  lastActiveDate: string | null;
  /** A streak that broke and could still be brought back. */
  lapse: Lapse | null;
  /** How many streaks a feather has brought back, for the profile. */
  restored: number;
}

/** A streak that ended, and what it would take to have it back. */
export interface Lapse {
  /** How long the streak was when it broke. */
  length: number;
  /** Days missed in the gap. */
  missed: number;
  /** The last day the streak was alive. */
  lastActiveDate: string;
  /** The day the learner came back, which is when the few days start. */
  returnedOn: string;
}

/** At most three at a time, so they stay worth something (spec 3.7). */
export const MAX_FEATHERS = 3;
/** One feather covers a whole gap of up to this many missed days. */
export const DAYS_A_FEATHER_COVERS = 7;
/** How long after coming back a feather may still be spent. */
export const DAYS_TO_RESTORE = 3;
/** Days in a row that earn a feather. */
export const DAYS_PER_FEATHER = 7;
/** A streak this short is not worth a feather, and is not offered one. */
export const WORTH_RESTORING = 3;

export function newStreakState(): StreakState {
  return { current: 0, longest: 0, feathers: 0, lastActiveDate: null, lapse: null, restored: 0 };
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
 * Next day      -> the streak grows, and a week in a row earns a feather.
 * A gap         -> the streak breaks and starts again at one, with today
 *                  counted: the learner is here. What it was is remembered,
 *                  so a feather can bring it back for a few days.
 */
export function recordActivity(state: StreakState, now: Date): StreakState {
  const today = toLocalDate(now);

  if (state.lastActiveDate === null) {
    return earnForAWeek({ ...state, current: 1, longest: Math.max(state.longest, 1) }, today);
  }

  const gap = daysBetween(state.lastActiveDate, today);

  if (gap <= 0) return state; // already counted today
  if (gap === 1) {
    const current = state.current + 1;
    return earnForAWeek({ ...state, current, longest: Math.max(state.longest, current) }, today);
  }

  const missed = gap - 1;
  return {
    ...state,
    current: 1,
    longest: Math.max(state.longest, state.current),
    lastActiveDate: today,
    // A two-day streak is not a loss worth spending a feather on; anything
    // longer is remembered, whether or not there is a feather in hand today.
    lapse:
      state.current >= WORTH_RESTORING
        ? {
            length: state.current,
            missed,
            lastActiveDate: state.lastActiveDate,
            returnedOn: today,
          }
        : null,
  };
}

/** One feather per seven days in a row, up to three in hand. */
function earnForAWeek(state: StreakState, today: string): StreakState {
  const earned = Math.floor(state.current / DAYS_PER_FEATHER);
  const before = Math.floor((state.current - 1) / DAYS_PER_FEATHER);
  const feathers = earned > before ? Math.min(MAX_FEATHERS, state.feathers + 1) : state.feathers;
  return { ...state, feathers, lastActiveDate: today };
}

/** A feather earned somewhere other than the calendar — finishing a place. */
export function earnFeather(state: StreakState): StreakState {
  return { ...state, feathers: Math.min(MAX_FEATHERS, state.feathers + 1) };
}

/** Whether a feather is earned when the streak passes this many days. */
export function earnsFeatherAt(days: number): boolean {
  return days > 0 && days % DAYS_PER_FEATHER === 0;
}

/**
 * The streak that is waiting to be brought back, if there is one and it still
 * can be. Null the rest of the time, which is nearly always.
 */
export function restorable(state: StreakState, now: Date): Lapse | null {
  const { lapse } = state;
  if (!lapse) return null;
  if (state.feathers < 1) return null;
  // One feather covers a week away. A longer gap is a fresh start, and saying
  // so plainly beats offering something that cannot be given.
  if (lapse.missed > DAYS_A_FEATHER_COVERS) return null;
  const since = daysBetween(lapse.returnedOn, toLocalDate(now));
  if (since < 0 || since > DAYS_TO_RESTORE) return null;
  return lapse;
}

/** Days left to spend a feather on the waiting streak, at least one. */
export function daysLeftToRestore(lapse: Lapse, now: Date): number {
  const since = daysBetween(lapse.returnedOn, toLocalDate(now));
  return Math.max(1, DAYS_TO_RESTORE - since + 1);
}

/**
 * Spends a feather and has the streak back, as though the days away had been
 * walked: what it was, plus every day since coming back.
 */
export function restoreStreak(state: StreakState, now: Date): StreakState {
  const lapse = restorable(state, now);
  if (!lapse) return state;

  const sinceReturn = daysBetween(lapse.returnedOn, toLocalDate(now));
  const current = lapse.length + sinceReturn + 1;
  return {
    ...state,
    current,
    longest: Math.max(state.longest, current),
    feathers: state.feathers - 1,
    restored: state.restored + 1,
    lapse: null,
  };
}

/**
 * What the streak looks like *today* without recording activity — so the path
 * can show an accurate number before the learner does anything.
 */
export function displayedStreak(state: StreakState, now: Date): number {
  if (state.lastActiveDate === null) return 0;
  const gap = daysBetween(state.lastActiveDate, toLocalDate(now));
  // Yesterday still counts: a streak does not end until a day is actually
  // missed, so nobody opens the app in the morning to find it already gone.
  return gap <= 1 ? state.current : 0;
}

export function isActiveToday(state: StreakState, now: Date): boolean {
  return state.lastActiveDate === toLocalDate(now);
}

/**
 * Reads a stored streak, whatever shape it was stored in.
 *
 * Streaks were kept with "freezes" that were spent automatically on a missed
 * day. Feathers replace them: a freeze in hand becomes a feather in hand, so
 * nobody is worse off for the change, and the days a freeze silently covered
 * are left where they are rather than reopened.
 */
export function readStreak(stored: unknown): StreakState {
  const base = newStreakState();
  if (!stored || typeof stored !== 'object') return base;
  const raw = stored as Partial<StreakState> & { freezes?: number };

  return {
    current: raw.current ?? base.current,
    longest: raw.longest ?? base.longest,
    feathers: Math.min(MAX_FEATHERS, raw.feathers ?? raw.freezes ?? 0),
    lastActiveDate: raw.lastActiveDate ?? null,
    lapse: raw.lapse ?? null,
    restored: raw.restored ?? 0,
  };
}
