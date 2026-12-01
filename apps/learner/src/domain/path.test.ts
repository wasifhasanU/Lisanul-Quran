import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { planPath } from './path.ts';

describe('the path map', () => {
  it('groups words into units of ten and lessons of five', () => {
    const units = planPath(FIXTURE_WORDS, []);
    expect(units).toHaveLength(2);
    expect(units[0]!.lessons).toHaveLength(2);
    expect(units[0]!.lessons[0]!.words).toHaveLength(5);
  });

  it('marks exactly one lesson as current', () => {
    const states = planPath(FIXTURE_WORDS, []).flatMap((unit) =>
      unit.lessons.map((lesson) => lesson.state),
    );
    expect(states.filter((state) => state === 'current')).toHaveLength(1);
    expect(states[0]).toBe('current');
  });

  it('moves the current lesson along as lessons are completed', () => {
    const units = planPath(FIXTURE_WORDS, ['unit-1-lesson-1']);
    expect(units[0]!.lessons[0]!.state).toBe('done');
    expect(units[0]!.lessons[1]!.state).toBe('current');
    expect(units[1]!.lessons[0]!.state).toBe('locked');
  });

  it('locks everything after the current lesson', () => {
    const units = planPath(FIXTURE_WORDS, []);
    const after = units.flatMap((unit) => unit.lessons).slice(1);
    expect(after.every((lesson) => lesson.state === 'locked')).toBe(true);
  });

  it('keeps the order experts gave, not the order rows arrived in', () => {
    const shuffled = [...FIXTURE_WORDS].reverse();
    const units = planPath(shuffled, []);
    expect(units[0]!.lessons[0]!.words.map((word) => word.sort_order)).toEqual([1, 2, 3, 4, 5]);
  });

  it('shows nothing when no words are published', () => {
    expect(planPath([], [])).toEqual([]);
  });
});
