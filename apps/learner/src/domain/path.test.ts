import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { planPath } from './path.ts';

describe('the path map', () => {
  it('groups words into units of ten and lessons of five', () => {
    const units = planPath(FIXTURE_WORDS, [], 'en');
    expect(units).toHaveLength(2);
    expect(units[0]!.lessons).toHaveLength(2);
    expect(units[0]!.lessons[0]!.words).toHaveLength(5);
  });

  it('marks exactly one lesson as current', () => {
    const states = planPath(FIXTURE_WORDS, [], 'en').flatMap((unit) =>
      unit.lessons.map((lesson) => lesson.state),
    );
    expect(states.filter((state) => state === 'current')).toHaveLength(1);
    expect(states[0]).toBe('current');
  });

  it('moves the current lesson along as lessons are completed', () => {
    const units = planPath(FIXTURE_WORDS, ['unit-1-lesson-1'], 'en');
    expect(units[0]!.lessons[0]!.state).toBe('done');
    expect(units[0]!.lessons[1]!.state).toBe('current');
    expect(units[1]!.lessons[0]!.state).toBe('locked');
  });

  it('locks everything after the current lesson', () => {
    const units = planPath(FIXTURE_WORDS, [], 'en');
    const after = units.flatMap((unit) => unit.lessons).slice(1);
    expect(after.every((lesson) => lesson.state === 'locked')).toBe(true);
  });

  it('gives the same order however the rows arrive', () => {
    const forwards = planPath(FIXTURE_WORDS, [], 'en');
    const backwards = planPath([...FIXTURE_WORDS].reverse(), [], 'en');
    const ids = (plan: ReturnType<typeof planPath>) =>
      plan.flatMap((unit) => unit.lessons.flatMap((lesson) => lesson.words.map((w) => w.id)));
    expect(ids(backwards)).toEqual(ids(forwards));
  });

  it('leaves out words with no meaning in the chosen language', () => {
    const withoutBangla = FIXTURE_WORDS.map((word, index) =>
      index < 10 ? { ...word, meaning_bn: null } : word,
    );
    const taught = planPath(withoutBangla, [], 'bn').flatMap((unit) =>
      unit.lessons.flatMap((lesson) => lesson.words),
    );
    expect(taught).toHaveLength(10);
    expect(taught.every((word) => word.meaning_bn !== null)).toBe(true);
  });

  it('shows nothing when no words are published', () => {
    expect(planPath([], [], 'en')).toEqual([]);
  });
});
