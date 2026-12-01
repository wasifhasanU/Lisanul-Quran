import { describe, expect, it } from 'vitest';
import {
  dueOrder,
  isDue,
  MAX_INTERVAL_DAYS,
  MAX_STRENGTH,
  newSrsState,
  review,
  strengthFraction,
} from './srs.ts';

const NOW = new Date('2026-12-01T09:00:00.000Z');
const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);

describe('SRS scheduling', () => {
  it('starts a new word due immediately', () => {
    expect(isDue(newSrsState(), NOW)).toBe(true);
  });

  it('grows the interval on each correct answer', () => {
    let state = review(newSrsState(), 'good', NOW);
    expect(state.strength).toBe(1);
    expect(state.intervalDays).toBe(1);

    state = review(state, 'good', day(1));
    expect(state.strength).toBe(2);
    expect(state.intervalDays).toBe(3);

    const third = review(state, 'good', day(4));
    expect(third.intervalDays).toBeGreaterThan(3);
  });

  it('drops one box on a wrong answer instead of resetting to zero', () => {
    let state = newSrsState();
    for (let i = 0; i < 4; i++) state = review(state, 'good', day(i));
    expect(state.strength).toBe(4);

    const after = review(state, 'again', day(5));
    expect(after.strength).toBe(3);
    expect(after.wrongCount).toBe(1);
  });

  it('never goes below zero or above the maximum', () => {
    let low = newSrsState();
    for (let i = 0; i < 5; i++) low = review(low, 'again', day(i));
    expect(low.strength).toBe(0);

    let high = newSrsState();
    for (let i = 0; i < 20; i++) high = review(high, 'easy', day(i));
    expect(high.strength).toBe(MAX_STRENGTH);
    expect(strengthFraction(high)).toBe(1);
  });

  it('brings a wrong answer back immediately', () => {
    const state = review(newSrsState(), 'again', NOW);
    expect(state.intervalDays).toBe(0);
    expect(isDue(state, NOW)).toBe(true);
  });

  it('marks a wrong answer as needing practice until answered easily', () => {
    const wrong = review(newSrsState(), 'again', NOW);
    expect(wrong.needsPractice).toBe(true);

    const stillPracticing = review(wrong, 'good', day(1));
    expect(stillPracticing.needsPractice).toBe(true);

    const cleared = review(stillPracticing, 'easy', day(2));
    expect(cleared.needsPractice).toBe(false);
  });

  it('caps the interval so the due date can never overflow', () => {
    let state = newSrsState();
    for (let i = 0; i < 40; i++) state = review(state, 'easy', day(i));
    expect(state.intervalDays).toBeLessThanOrEqual(MAX_INTERVAL_DAYS);
    expect(Number.isFinite(new Date(state.dueAt!).getTime())).toBe(true);
  });

  it('moves ease within sane bounds', () => {
    let state = newSrsState();
    for (let i = 0; i < 30; i++) state = review(state, 'again', day(i));
    expect(state.ease).toBeGreaterThanOrEqual(130);

    let easy = newSrsState();
    for (let i = 0; i < 30; i++) easy = review(easy, 'easy', day(i));
    expect(easy.ease).toBeLessThanOrEqual(350);
  });

  it('orders due words with the most overdue first', () => {
    const items = [
      { id: 'later', srs: { ...newSrsState(), dueAt: day(-1).toISOString() } },
      { id: 'earlier', srs: { ...newSrsState(), dueAt: day(-5).toISOString() } },
      { id: 'future', srs: { ...newSrsState(), dueAt: day(5).toISOString() } },
    ];
    expect(dueOrder(items, NOW).map((item) => item.id)).toEqual(['earlier', 'later']);
  });
});
