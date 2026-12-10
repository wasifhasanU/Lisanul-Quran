import type { Finished } from './gifts.ts';
import { lessonsFor, WORDS_PER_LESSON } from './lesson.ts';
import { isTeachable } from './teachable.ts';
import type { LearnerWord, Language } from '../data/types.ts';

/**
 * The path: the course as one continuous run of lessons.
 *
 * There are no levels, no units and no places. A learner walks from the first
 * lesson to the last, numbered straight through, so how far along they are is
 * a single number (spec 3.1).
 *
 * The order is `word.sort_order`, decided at import by how common the word is
 * and frozen there; nothing is worked out here. The path is read from what the
 * sources and the experts arranged, so a word can be moved in the portal
 * without an app release.
 *
 * Only words with a meaning in the language being learned appear; the rest are
 * not yet teachable and wait for an expert in the portal.
 *
 * Exactly one lesson is "current" — the first unfinished one — so there is
 * always one obvious next step (CLAUDE.md rule 4).
 */

/** How many lessons between one milestone and the next. */
export const LESSONS_PER_MILESTONE = 10;

export interface LessonPlan {
  lessonId: string;
  /** Where this lesson comes on the path, from 1. */
  lessonNumber: number;
  words: LearnerWord[];
  state: 'done' | 'current' | 'locked';
  /**
   * A marker every tenth lesson. Nothing is named or described — it is simply
   * further along than the rest, and reaching it is worth stopping for.
   */
  milestone: boolean;
}

/**
 * A lesson's id.
 *
 * It is only half the story: whether a lesson is finished is worked out from
 * the words themselves (see `planPath`), which survives the course being
 * rearranged under a learner's feet.
 */
export function lessonIdFor(lesson: number): string {
  return `lesson-${lesson}`;
}

export function isMilestone(lessonNumber: number): boolean {
  return lessonNumber > 0 && lessonNumber % LESSONS_PER_MILESTONE === 0;
}

export function planPath(
  words: readonly LearnerWord[],
  completed: readonly string[],
  language: Language,
  learned: ReadonlySet<string> = new Set(),
): LessonPlan[] {
  const teachable = words
    .filter((word) => isTeachable(word, language))
    .sort((a, b) => a.sort_order - b.sort_order);

  const finished = new Set(completed);
  let foundCurrent = false;

  return lessonsFor(teachable, WORDS_PER_LESSON).map((lessonWords, index) => {
    const lessonNumber = index + 1;
    const lessonId = lessonIdFor(lessonNumber);

    // A lesson counts as finished either because it was finished under this
    // id, or because every word in it is already in the learner's word bank.
    // The second is what carries progress across a change to the course: the
    // words a learner knows are theirs, whatever lesson happens to hold them
    // now, and whatever the lesson was called when they learned them.
    const done =
      finished.has(lessonId) || (learned.size > 0 && lessonWords.every((w) => learned.has(w.id)));

    let state: LessonPlan['state'];
    if (done) state = 'done';
    else if (!foundCurrent) {
      state = 'current';
      foundCurrent = true;
    } else state = 'locked';

    return { lessonId, lessonNumber, words: lessonWords, state, milestone: isMilestone(lessonNumber) };
  });
}

/**
 * What a learner has just finished, in the terms the gift rules are written
 * in: which lesson, and whether it was a milestone.
 *
 * A review is not a lesson of the path — it covers ground already walked — so
 * it is not a finished lesson here, and earns nothing.
 */
export function finishedLesson(
  plan: readonly LessonPlan[],
  lessonId: string,
  perfect: boolean,
): Finished | null {
  const lesson = plan.find((one) => one.lessonId === lessonId);
  if (!lesson) return null;

  return {
    lessonId,
    lessonNumber: lesson.lessonNumber,
    words: lesson.words,
    milestone: lesson.milestone,
    // Which milestone it is, and how many there are in all: a gift that comes
    // round every so often has to be counted against the real path, which
    // grows as words are added.
    milestoneNumber: Math.floor(lesson.lessonNumber / LESSONS_PER_MILESTONE),
    milestonesInAll: Math.floor(plan.length / LESSONS_PER_MILESTONE),
    lastOfAll: plan.at(-1)?.lessonId === lessonId,
    perfect,
  };
}

/** The one lesson to do next. */
export function currentLesson(plan: readonly LessonPlan[]): LessonPlan | null {
  return plan.find((lesson) => lesson.state === 'current') ?? null;
}

/** How many of the path's lessons are behind the learner. */
export function walked(plan: readonly LessonPlan[]): number {
  return plan.filter((lesson) => lesson.state === 'done').length;
}

/**
 * Whether finishing this lesson reaches a milestone.
 *
 * The one moment Hudhud celebrates rather than walking on: every tenth
 * lesson, with more path ahead or not.
 */
export function reachesMilestone(plan: readonly LessonPlan[], lessonId: string): boolean {
  return plan.find((lesson) => lesson.lessonId === lessonId)?.milestone ?? false;
}
