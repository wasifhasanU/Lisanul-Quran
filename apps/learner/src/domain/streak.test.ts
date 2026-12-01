import { describe, expect, it } from 'vitest';
import {
  DAYS_PER_FREEZE,
  displayedStreak,
  isActiveToday,
  newStreakState,
  recordActivity,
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
    const state = runDays(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(state.current).toBe(3);
    expect(state.longest).toBe(3);
  });

  it('earns one freeze per seven-day streak', () => {
    const week = Array.from({ length: DAYS_PER_FREEZE }, (_, i) => `2026-12-0${i + 1}`);
    const state = runDays(week);
    expect(state.current).toBe(7);
    expect(state.freezes).toBe(1);
  });

  it('spends a freeze on a missed day and keeps the streak', () => {
    const week = Array.from({ length: 7 }, (_, i) => `2026-12-0${i + 1}`);
    let state = runDays(week);
    expect(state.freezes).toBe(1);

    // Skips 8 December, returns on the 9th.
    state = recordActivity(state, at('2026-12-09'));
    expect(state.current).toBe(8);
    expect(state.freezes).toBe(0);
    expect(state.freezesUsed).toBe(1);
  });

  it('restarts at one, never zero, when the user returns without a freeze', () => {
    let state = runDays(['2026-12-01', '2026-12-02']);
    state = recordActivity(state, at('2026-12-10'));
    expect(state.current).toBe(1);
    expect(state.longest).toBe(2);
  });

  it('shows a streak as unbroken on the day after, before practising', () => {
    const state = runDays(['2026-12-01', '2026-12-02']);
    expect(displayedStreak(state, at('2026-12-03'))).toBe(2);
  });

  it('shows zero only once the gap is beyond what freezes cover', () => {
    const state = runDays(['2026-12-01', '2026-12-02']);
    expect(state.freezes).toBe(0);
    expect(displayedStreak(state, at('2026-12-05'))).toBe(0);
  });

  it('knows whether today is already counted', () => {
    const state = recordActivity(newStreakState(), at('2026-12-01'));
    expect(isActiveToday(state, at('2026-12-01'))).toBe(true);
    expect(isActiveToday(state, at('2026-12-02'))).toBe(false);
  });

  it('uses the local calendar date, not UTC', () => {
    const lateEvening = new Date('2026-12-01T23:30:00');
    expect(toLocalDate(lateEvening)).toBe('2026-12-01');
  });
});
