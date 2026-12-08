import { describe, expect, it } from 'vitest';
import {
  DAYS_A_FEATHER_COVERS,
  DAYS_PER_FEATHER,
  DAYS_TO_RESTORE,
  daysLeftToRestore,
  displayedStreak,
  earnFeather,
  isActiveToday,
  MAX_FEATHERS,
  newStreakState,
  readStreak,
  recordActivity,
  restorable,
  restoreStreak,
  toLocalDate,
  type StreakState,
} from './streak.ts';

/** Local noon, so the test never straddles a timezone boundary. */
const at = (iso: string) => new Date(`${iso}T12:00:00`);

function runDays(days: string[]): StreakState {
  let state = newStreakState();
  for (const day of days) state = recordActivity(state, at(day));
  return state;
}

/** `count` days in a row from 1 December 2026. */
const inARow = (count: number) =>
  Array.from({ length: count }, (_, index) => toLocalDate(new Date(2026, 11, 1 + index)));

describe('streaks', () => {
  it('counts the first day as one', () => {
    const state = recordActivity(newStreakState(), at('2026-12-01'));
    expect(state.current).toBe(1);
    expect(state.longest).toBe(1);
  });

  it('does not double-count the same day', () => {
    let state = recordActivity(newStreakState(), at('2026-12-01'));
    state = recordActivity(state, at('2026-12-01'));
    expect(state.current).toBe(1);
  });

  it('grows across consecutive days', () => {
    const state = runDays(inARow(3));
    expect(state.current).toBe(3);
    expect(state.longest).toBe(3);
  });

  it('breaks honestly when a day is missed, and starts again at one', () => {
    let state = runDays(inARow(5));
    state = recordActivity(state, at('2026-12-07')); // the 6th was missed
    expect(state.current).toBe(1);
    expect(state.longest).toBe(5);
  });

  it('remembers what was lost, so it can be asked for back', () => {
    let state = runDays(inARow(5));
    state = recordActivity(state, at('2026-12-07'));
    expect(state.lapse).toEqual({
      length: 5,
      missed: 1,
      lastActiveDate: '2026-12-05',
      returnedOn: '2026-12-07',
    });
  });

  it('does not make a fuss over losing a two-day streak', () => {
    let state = runDays(inARow(2));
    state = recordActivity(state, at('2026-12-05'));
    expect(state.lapse).toBeNull();
  });

  it('still counts yesterday: the number does not vanish overnight', () => {
    const state = runDays(inARow(4));
    expect(displayedStreak(state, at('2026-12-05'))).toBe(4);
    expect(displayedStreak(state, at('2026-12-06'))).toBe(0);
  });

  it('knows whether today has been done', () => {
    const state = runDays(inARow(1));
    expect(isActiveToday(state, at('2026-12-01'))).toBe(true);
    expect(isActiveToday(state, at('2026-12-02'))).toBe(false);
  });
});

describe('Hudhud feathers', () => {
  it('earns one for a week in a row', () => {
    const state = runDays(inARow(DAYS_PER_FEATHER));
    expect(state.current).toBe(7);
    expect(state.feathers).toBe(1);
  });

  it('earns one for finishing a place on the journey', () => {
    expect(earnFeather(newStreakState()).feathers).toBe(1);
  });

  it('never holds more than three', () => {
    let state = newStreakState();
    for (let i = 0; i < 10; i++) state = earnFeather(state);
    expect(state.feathers).toBe(MAX_FEATHERS);
  });

  it('brings back the streak it was broken on', () => {
    let state = earnFeather(runDays(inARow(12)));
    state = recordActivity(state, at('2026-12-15')); // two days missed
    expect(state.current).toBe(1);

    expect(restorable(state, at('2026-12-15'))).not.toBeNull();
    state = restoreStreak(state, at('2026-12-15'));
    expect(state.current).toBe(13);
    expect(state.feathers).toBe(1); // the week in a row earned one too
    expect(state.restored).toBe(1);
    expect(state.lapse).toBeNull();
  });

  it('counts the days walked since coming back, not only the old streak', () => {
    let state = earnFeather(runDays(inARow(12)));
    state = recordActivity(state, at('2026-12-15'));
    state = recordActivity(state, at('2026-12-16'));
    state = restoreStreak(state, at('2026-12-16'));
    expect(state.current).toBe(14);
  });

  it('covers a whole week away with one feather', () => {
    let state = earnFeather(runDays(inARow(10)));
    state = recordActivity(state, at('2026-12-18')); // seven days missed
    expect(state.lapse?.missed).toBe(DAYS_A_FEATHER_COVERS);
    expect(restorable(state, at('2026-12-18'))).not.toBeNull();
  });

  it('cannot cover longer than that, and says so by offering nothing', () => {
    let state = earnFeather(runDays(inARow(10)));
    state = recordActivity(state, at('2026-12-20')); // nine days missed
    expect(restorable(state, at('2026-12-20'))).toBeNull();
  });

  it('offers nothing when there is no feather in hand', () => {
    // Five days in a row: a streak worth remembering, but short of the week
    // that would have earned a feather.
    let state = runDays(inARow(5));
    state = recordActivity(state, at('2026-12-08'));
    expect(state.feathers).toBe(0);
    expect(state.lapse).not.toBeNull();
    expect(restorable(state, at('2026-12-08'))).toBeNull();
  });

  it('lets the chance pass quietly after a few days', () => {
    let state = earnFeather(runDays(inARow(10)));
    state = recordActivity(state, at('2026-12-13'));

    expect(restorable(state, at('2026-12-16'))).not.toBeNull();
    expect(daysLeftToRestore(state.lapse!, at('2026-12-16'))).toBe(1);
    expect(restorable(state, at('2026-12-17'))).toBeNull();
  });

  it('counts down the days left, never below one', () => {
    let state = earnFeather(runDays(inARow(10)));
    state = recordActivity(state, at('2026-12-13'));
    expect(daysLeftToRestore(state.lapse!, at('2026-12-13'))).toBe(DAYS_TO_RESTORE + 1);
  });

  it('does nothing at all when there is nothing to restore', () => {
    const state = runDays(inARow(3));
    expect(restoreStreak(state, at('2026-12-03'))).toEqual(state);
  });
});

describe('reading a streak that was stored before feathers', () => {
  it('turns a freeze in hand into a feather in hand', () => {
    const old = {
      current: 9,
      longest: 12,
      freezes: 2,
      freezesUsed: 1,
      lastActiveDate: '2026-12-01',
    };
    expect(readStreak(old)).toEqual({
      current: 9,
      longest: 12,
      feathers: 2,
      lastActiveDate: '2026-12-01',
      lapse: null,
      restored: 0,
    });
  });

  it('reads a streak stored since, unchanged', () => {
    const state = earnFeather(runDays(inARow(3)));
    expect(readStreak(state)).toEqual(state);
  });

  it('starts fresh from nothing at all', () => {
    expect(readStreak(undefined)).toEqual(newStreakState());
    expect(readStreak(null)).toEqual(newStreakState());
  });
});
