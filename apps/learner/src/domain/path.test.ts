import { describe, expect, it } from 'vitest';
import { FIXTURE_WORDS } from '../data/fixtures.ts';
import type { LearnerWord } from '../data/types.ts';
import {
  currentLesson,
  finishedLesson,
  isMilestone,
  LESSONS_PER_MILESTONE,
  lessonIdFor,
  planPath,
  reachesMilestone,
  walked,
} from './path.ts';

/**
 * The path is read from the order the sources and the experts arranged, and a
 * lesson counts as finished from the words a learner knows rather than from
 * where that lesson used to sit. The second part is what has to survive the
 * course being rearranged, and it has been rearranged several times now, so
 * most of what is tested here is that.
 */

/** A path of `count` words, in order. */
function course(count: number): LearnerWord[] {
  return Array.from({ length: count }, (_, index) => ({
    ...FIXTURE_WORDS[0]!,
    id: `w-${index}`,
    arabic: `تَجْرِبَة ${index}`,
    sort_order: index + 1,
  }));
}

const ids = (words: readonly LearnerWord[]) => words.map((word) => word.id);

describe('the path', () => {
  const plan = planPath(course(80), [], 'en');

  it('is one continuous run of lessons, numbered straight through', () => {
    expect(plan).toHaveLength(16);
    expect(plan.map((lesson) => lesson.lessonNumber)).toEqual(
      Array.from({ length: 16 }, (_, index) => index + 1),
    );
  });

  it('teaches every word, each in exactly one lesson', () => {
    const taught = plan.flatMap((lesson) => ids(lesson.words));
    expect(taught).toHaveLength(80);
    expect(new Set(taught).size).toBe(80);
  });

  it('keeps the words in the order the import settled', () => {
    const taught = plan.flatMap((lesson) => lesson.words.map((word) => word.sort_order));
    expect(taught).toEqual([...taught].sort((a, b) => a - b));
  });

  it('sorts by sort_order even where the words arrive jumbled', () => {
    const jumbled = [...course(10)].reverse();
    const first = planPath(jumbled, [], 'en')[0]!;
    expect(ids(first.words)).toEqual(['w-0', 'w-1', 'w-2', 'w-3', 'w-4']);
  });

  it('has exactly one current lesson: the first unfinished one', () => {
    const current = plan.filter((lesson) => lesson.state === 'current');
    expect(current).toHaveLength(1);
    expect(current[0]!.lessonNumber).toBe(1);
    expect(currentLesson(plan)?.lessonId).toBe(lessonIdFor(1));
  });

  it('locks everything after the current lesson', () => {
    expect(plan.slice(1).every((lesson) => lesson.state === 'locked')).toBe(true);
  });

  it('has no current lesson at all once the path is walked', () => {
    const done = plan.map((lesson) => lesson.lessonId);
    const walkedPlan = planPath(course(80), done, 'en');
    expect(currentLesson(walkedPlan)).toBeNull();
    expect(walked(walkedPlan)).toBe(16);
  });
});

describe('carrying progress across a change to the course', () => {
  it('counts a lesson finished when it was finished under that id', () => {
    const plan = planPath(course(20), [lessonIdFor(1)], 'en');
    expect(plan[0]!.state).toBe('done');
    expect(plan[1]!.state).toBe('current');
  });

  it('counts a lesson finished when every word in it is already known', () => {
    // The words a learner knows are theirs, whatever lesson happens to hold
    // them now. This is what survives the path being rebuilt.
    const words = course(20);
    const learned = new Set(words.slice(0, 10).map((word) => word.id));
    const plan = planPath(words, [], 'en', learned);

    expect(plan.slice(0, 2).map((lesson) => lesson.state)).toEqual(['done', 'done']);
    expect(plan[2]!.state).toBe('current');
  });

  it('puts the learner at the first lesson that still has an unlearned word', () => {
    const words = course(20);
    // Everything but one word of lesson 2.
    const learned = new Set(
      words.filter((word) => word.sort_order !== 7).map((word) => word.id),
    );
    const plan = planPath(words, [], 'en', learned);

    expect(currentLesson(plan)?.lessonNumber).toBe(2);
  });

  it('does not count a part-learned lesson as finished', () => {
    const words = course(10);
    const learned = new Set([words[0]!.id, words[1]!.id]);
    expect(planPath(words, [], 'en', learned)[0]!.state).toBe('current');
  });
});

describe('milestones', () => {
  it('falls on every tenth lesson and nowhere else', () => {
    expect(LESSONS_PER_MILESTONE).toBe(10);
    expect([10, 20, 100].every(isMilestone)).toBe(true);
    expect([0, 1, 9, 11, 19].some(isMilestone)).toBe(false);
  });

  it('marks those lessons on the path', () => {
    const plan = planPath(course(150), [], 'en');
    const marked = plan.filter((lesson) => lesson.milestone).map((l) => l.lessonNumber);
    expect(marked).toEqual([10, 20, 30]);
  });

  it('is reached by finishing the tenth lesson, not the ninth or the eleventh', () => {
    const plan = planPath(course(150), [], 'en');
    expect(reachesMilestone(plan, lessonIdFor(10))).toBe(true);
    expect(reachesMilestone(plan, lessonIdFor(9))).toBe(false);
    expect(reachesMilestone(plan, lessonIdFor(11))).toBe(false);
  });

  it('is not reached by a lesson that is not on the path at all', () => {
    expect(reachesMilestone(planPath(course(50), [], 'en'), 'review')).toBe(false);
  });
});

describe('what a finished lesson is, to the gift rules', () => {
  const plan = planPath(course(150), [], 'en');

  it('describes an ordinary lesson as no milestone', () => {
    const finished = finishedLesson(plan, lessonIdFor(3), false);
    expect(finished?.lessonNumber).toBe(3);
    expect(finished?.milestone).toBe(false);
    expect(finished?.words).toHaveLength(5);
  });

  it('describes a milestone, and which one it is', () => {
    const finished = finishedLesson(plan, lessonIdFor(20), false);
    expect(finished?.milestone).toBe(true);
    expect(finished?.milestoneNumber).toBe(2);
    expect(finished?.milestonesInAll).toBe(3);
  });

  it('marks the last lesson of all as the last', () => {
    expect(finishedLesson(plan, lessonIdFor(30), false)?.lastOfAll).toBe(true);
    expect(finishedLesson(plan, lessonIdFor(29), false)?.lastOfAll).toBe(false);
  });

  it('carries whether the lesson was perfect', () => {
    expect(finishedLesson(plan, lessonIdFor(1), true)?.perfect).toBe(true);
  });

  it('is nothing for a lesson the path does not hold, so a review earns nothing', () => {
    expect(finishedLesson(plan, 'review', false)).toBeNull();
  });
});

describe('words an expert has not finished', () => {
  it('leaves a word with no meaning in the language being learned off the path', () => {
    const words = course(10).map((word, index) =>
      index < 3 ? { ...word, meaning_en: null, meaning_bn: null } : word,
    );
    const taught = planPath(words, [], 'en').flatMap((lesson) => lesson.words);
    expect(taught).toHaveLength(7);
  });
});
