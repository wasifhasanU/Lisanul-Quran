import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord, Placement } from '../data/types.ts';
import { lessonIdFor, planPath, type SectionPlan } from './path.ts';

/**
 * The path is read from the course as the experts arranged it, and a lesson
 * counts as finished from the words a learner knows — not from where that
 * lesson used to sit. The second part is what has to survive the course being
 * rearranged, so most of what is tested here is that.
 */

const lessons = (plan: SectionPlan[]) => plan.flatMap((s) => s.units.flatMap((u) => u.lessons));
const words = (plan: SectionPlan[]) => lessons(plan).flatMap((lesson) => lesson.words);

function placement(level: number, unit: number, name: string): Placement {
  return {
    levelNumber: level,
    levelName: { en: `Level ${level}`, bn: `স্তর ${level}` },
    unitNumber: unit,
    unitName: { en: name, bn: `${name} (বাংলা)` },
  };
}

/** A course of `count` words, laid out level by level as the import does. */
function course(count: number): LearnerWord[] {
  return Array.from({ length: count }, (_, index) => {
    const level = index < 100 ? 1 : index < 150 ? 2 : 3;
    const within = level === 1 ? index : level === 2 ? index - 100 : index - 150;
    const unit = level === 3 ? Math.floor(within / 25) + 1 : Math.floor(within / 10) + 1;
    const name = level === 3 ? `Subject ${unit}` : `Unit ${unit}`;
    return {
      ...FIXTURE_WORDS[0]!,
      id: `w-${index}`,
      arabic: `تَجْرِبَة ${index}`,
      sort_order: index + 1,
      placement: placement(level, unit, name),
    };
  });
}

describe('the path map', () => {
  const plan = planPath(course(500), [], 'en');

  it('follows the levels the course is arranged in', () => {
    expect(plan.map((section) => section.name)).toEqual(['Level 1', 'Level 2', 'Level 3']);
    expect(plan[0]!.units).toHaveLength(10);
    expect(plan[1]!.units).toHaveLength(5);
    expect(plan[2]!.units).toHaveLength(14);
  });

  it('names a unit as the course names it, subject groups included', () => {
    expect(plan[0]!.units[0]!.name).toBe('Unit 1');
    expect(plan[2]!.units[0]!.name).toBe('Subject 1');
  });

  it('names them in Bangla for a Bangla learner', () => {
    const bangla = planPath(course(500), [], 'bn');
    expect(bangla[0]!.name).toBe('স্তর 1');
    expect(bangla[2]!.units[0]!.name).toBe('Subject 1 (বাংলা)');
  });

  it('cuts each unit into lessons of five', () => {
    expect(plan[0]!.units[0]!.lessons).toHaveLength(2);
    expect(plan[0]!.units[0]!.lessons[0]!.words).toHaveLength(5);
    expect(plan[2]!.units[0]!.lessons).toHaveLength(5);
  });

  it('keeps the words in the order the course puts them', () => {
    expect(
      words(plan)
        .map((w) => w.id)
        .slice(0, 3),
    ).toEqual(['w-0', 'w-1', 'w-2']);
  });

  it('marks exactly one lesson as current and locks the rest', () => {
    const states = lessons(plan).map((lesson) => lesson.state);
    expect(states.filter((state) => state === 'current')).toHaveLength(1);
    expect(states[0]).toBe('current');
    expect(states.slice(1).every((state) => state === 'locked')).toBe(true);
  });

  it('leaves out words with no meaning in the chosen language', () => {
    const half = course(20).map((word, index) =>
      index < 10 ? { ...word, meaning_bn: null } : word,
    );
    const taught = words(planPath(half, [], 'bn'));
    expect(taught).toHaveLength(10);
  });

  it('shows nothing when no words are published', () => {
    expect(planPath([], [], 'en')).toEqual([]);
  });

  it('keeps a word with no level at the end rather than dropping it', () => {
    const [first, ...rest] = course(10);
    const plan = planPath([{ ...first!, placement: null }, ...rest], [], 'en');
    expect(words(plan)).toHaveLength(10);
    expect(plan.at(-1)!.units[0]!.lessons.at(-1)!.words.at(-1)!.id).toBe('w-0');
  });
});

describe('progress across a change to the course', () => {
  it('counts a lesson as done when every word in it is already learned', () => {
    const all = course(500);
    const learned = new Set(all.slice(0, 10).map((w) => w.id));
    const plan = planPath(all, [], 'en', learned);

    const first = plan[0]!.units[0]!.lessons;
    expect(first.map((lesson) => lesson.state)).toEqual(['done', 'done']);
    // The next lesson is the one to do, even though nothing was recorded
    // against a lesson id.
    expect(plan[0]!.units[1]!.lessons[0]!.state).toBe('current');
  });

  it('does not need the old lesson ids at all', () => {
    // These are the ids the app issued before the course was rearranged.
    // They match nothing now, and progress survives anyway.
    const all = course(500);
    const learned = new Set(all.slice(0, 25).map((w) => w.id));
    const plan = planPath(all, ['unit-1-lesson-1', 'unit-2-lesson-2'], 'en', learned);

    expect(lessons(plan).filter((lesson) => lesson.state === 'done')).toHaveLength(5);
    expect(lessons(plan).find((lesson) => lesson.state === 'current')!.words[0]!.id).toBe('w-25');
  });

  it('a half-learned lesson is not done', () => {
    const all = course(20);
    const learned = new Set(['w-0', 'w-1', 'w-2']);
    const plan = planPath(all, [], 'en', learned);
    expect(plan[0]!.units[0]!.lessons[0]!.state).toBe('current');
  });

  it('still honours a lesson finished under its own id', () => {
    const all = course(20);
    const id = lessonIdFor(1, 1, 1);
    const plan = planPath(all, [id], 'en');
    expect(plan[0]!.units[0]!.lessons[0]!.state).toBe('done');
    expect(plan[0]!.units[0]!.lessons[1]!.state).toBe('current');
  });

  it('names a lesson by where it sits in the course', () => {
    expect(lessonIdFor(3, 7, 2)).toBe('level-3-unit-7-lesson-2');
  });
});
