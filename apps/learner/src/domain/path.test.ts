import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import { lessonIdAt, planPath, type SectionPlan } from './path.ts';

/** Every lesson on the path, in order, whatever section it sits in. */
const lessons = (plan: SectionPlan[]) => plan.flatMap((s) => s.units.flatMap((u) => u.lessons));
const words = (plan: SectionPlan[]) => lessons(plan).flatMap((lesson) => lesson.words);

describe('the path map', () => {
  it('groups words into units of ten and lessons of five', () => {
    const plan = planPath(FIXTURE_WORDS, [], 'en');
    // Twenty fixture words: two units inside the first level, nothing beyond.
    expect(plan).toHaveLength(1);
    expect(plan[0]!.units).toHaveLength(2);
    expect(plan[0]!.units[0]!.lessons).toHaveLength(2);
    expect(plan[0]!.units[0]!.lessons[0]!.words).toHaveLength(5);
  });

  it('marks exactly one lesson as current', () => {
    const states = lessons(planPath(FIXTURE_WORDS, [], 'en')).map((lesson) => lesson.state);
    expect(states.filter((state) => state === 'current')).toHaveLength(1);
    expect(states[0]).toBe('current');
  });

  it('moves the current lesson along as lessons are completed', () => {
    const plan = planPath(FIXTURE_WORDS, ['unit-1-lesson-1'], 'en');
    const all = lessons(plan);
    expect(all[0]!.state).toBe('done');
    expect(all[1]!.state).toBe('current');
    expect(all[2]!.state).toBe('locked');
  });

  it('locks everything after the current lesson', () => {
    const after = lessons(planPath(FIXTURE_WORDS, [], 'en')).slice(1);
    expect(after.every((lesson) => lesson.state === 'locked')).toBe(true);
  });

  it('gives the same order however the rows arrive', () => {
    const forwards = planPath(FIXTURE_WORDS, [], 'en');
    const backwards = planPath([...FIXTURE_WORDS].reverse(), [], 'en');
    expect(words(backwards).map((w) => w.id)).toEqual(words(forwards).map((w) => w.id));
  });

  it('leaves out words with no meaning in the chosen language', () => {
    const withoutBangla = FIXTURE_WORDS.map((word, index) =>
      index < 10 ? { ...word, meaning_bn: null } : word,
    );
    const taught = words(planPath(withoutBangla, [], 'bn'));
    expect(taught).toHaveLength(10);
    expect(taught.every((word) => word.meaning_bn !== null)).toBe(true);
  });

  it('shows nothing when no words are published', () => {
    expect(planPath([], [], 'en')).toEqual([]);
  });
});

/**
 * A course of 500 words, to see the whole shape: a hundred in Level 1, fifty
 * in Level 2, and the rest in groups of twenty-five.
 */
const many = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    ...FIXTURE_WORDS[0]!,
    id: `w-${i}`,
    arabic: `تَجْرِبَة ${i}`,
    quran_count: count - i,
  }));

describe('the sections of the course', () => {
  const plan = planPath(many(500), [], 'en');

  it('opens with two levels and then runs in groups', () => {
    expect(plan.map((section) => section.name).slice(0, 4)).toEqual([
      'Level 1',
      'Level 2',
      'Group 3.1',
      'Group 3.2',
    ]);
    expect(plan).toHaveLength(16);
    expect(plan.at(-1)!.name).toBe('Group 3.14');
  });

  it('puts a hundred words in Level 1 and fifty in Level 2, in units of ten', () => {
    const size = (section: SectionPlan) =>
      section.units.flatMap((u) => u.lessons.flatMap((l) => l.words)).length;
    expect(size(plan[0]!)).toBe(100);
    expect(plan[0]!.units).toHaveLength(10);
    expect(size(plan[1]!)).toBe(50);
    expect(plan[1]!.units).toHaveLength(5);
  });

  it('makes each group twenty-five words in one unit of five lessons', () => {
    for (const group of plan.slice(2)) {
      expect(group.units).toHaveLength(1);
      expect(group.units[0]!.lessons).toHaveLength(5);
      expect(group.units[0]!.lessons.flatMap((l) => l.words)).toHaveLength(25);
    }
  });

  it('names its sections in Bangla for a Bangla learner', () => {
    const bangla = planPath(many(500), [], 'bn');
    expect(bangla[0]!.name).toBe('স্তর ১');
    expect(bangla[1]!.name).toBe('স্তর ২');
    expect(bangla[2]!.name).toBe('গ্রুপ ৩.১');
    expect(bangla.at(-1)!.name).toBe('গ্রুপ ৩.১৪');
  });

  it('numbers units from one again inside each section', () => {
    expect(plan[1]!.units.map((u) => u.unitNumber)).toEqual([1, 2, 3, 4, 5]);
  });

  it('shows a part-finished section rather than hiding it', () => {
    const plan = planPath(many(160), [], 'en');
    expect(plan.map((section) => section.name)).toEqual(['Level 1', 'Level 2', 'Group 3.1']);
    expect(plan.at(-1)!.units[0]!.lessons.flatMap((l) => l.words)).toHaveLength(10);
  });
});

describe('the ids a learner’s progress is recorded against', () => {
  it('counts straight through the course, ten words to a unit', () => {
    expect(lessonIdAt(0)).toBe('unit-1-lesson-1');
    expect(lessonIdAt(1)).toBe('unit-1-lesson-2');
    expect(lessonIdAt(2)).toBe('unit-2-lesson-1');
  });

  it('does not change when the course is divided into sections', () => {
    // The ids below are what the app issued when all 500 words were one long
    // level. A learner who finished those lessons must still find them done.
    const plan = planPath(many(500), [], 'en');
    const ids = lessons(plan).map((lesson) => lesson.lessonId);

    expect(ids).toHaveLength(100);
    expect(ids[0]).toBe('unit-1-lesson-1');
    // Level 2 begins at the 101st word, which is lesson 21 of the course.
    expect(plan[1]!.units[0]!.lessons[0]!.lessonId).toBe('unit-11-lesson-1');
    // The first group begins at the 151st, lesson 31 — unit 16's second half.
    expect(plan[2]!.units[0]!.lessons[0]!.lessonId).toBe('unit-16-lesson-1');
    expect(ids.at(-1)).toBe('unit-50-lesson-2');
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps a finished lesson finished wherever its section now is', () => {
    // That lesson was finished when it was the first half of unit 16; it is
    // now the opening lesson of Group 3.1, and it is still done.
    const plan = planPath(many(500), ['unit-16-lesson-1'], 'en');
    expect(plan[2]!.units[0]!.lessons[0]!.state).toBe('done');
    // The next lesson to do is still the earliest unfinished one.
    expect(lessons(plan).find((lesson) => lesson.state === 'current')!.lessonId).toBe(
      'unit-1-lesson-1',
    );
  });

  it('carries a whole first level of progress across the change', () => {
    // Twenty lessons finished under the old one-long-level path: Level 1 is
    // done, and the learner picks up at the start of Level 2.
    const finished = Array.from({ length: 20 }, (_, i) => lessonIdAt(i));
    const plan = planPath(many(500), finished, 'en');

    expect(plan[0]!.units.flatMap((u) => u.lessons).every((l) => l.state === 'done')).toBe(true);
    expect(plan[1]!.units[0]!.lessons[0]!.state).toBe('current');
  });
});
