import { lessonsFor, WORDS_PER_LESSON } from './lesson.ts';
import { orderForLearning } from './teachable.ts';
import type { LearnerWord, Language } from '../data/types.ts';

/**
 * The path map: teachable words grouped into units of ten and lessons of five.
 *
 * Only words with a meaning in the learner's language appear here — the rest
 * are not yet teachable and wait for an expert in the portal.
 *
 * Exactly one lesson is "current" — the first unfinished one. Everything after
 * it is locked, so there is always one obvious next step (CLAUDE.md rule 4).
 */
export interface UnitPlan {
  unitNumber: number;
  lessons: Array<{
    lessonId: string;
    lessonNumber: number;
    words: LearnerWord[];
    state: 'done' | 'current' | 'locked';
  }>;
}

const WORDS_PER_UNIT = 10;

/** Groups published words into units of ten and lessons of five, in order. */
export function planPath(
  words: readonly LearnerWord[],
  completed: readonly string[],
  language: Language,
): UnitPlan[] {
  const ordered = orderForLearning(words, language);
  const units: UnitPlan[] = [];
  let foundCurrent = false;

  for (let u = 0; u < Math.ceil(ordered.length / WORDS_PER_UNIT); u++) {
    const unitWords = ordered.slice(u * WORDS_PER_UNIT, (u + 1) * WORDS_PER_UNIT);
    const lessons = lessonsFor(unitWords, WORDS_PER_LESSON).map((lessonWords, l) => {
      const lessonId = `unit-${u + 1}-lesson-${l + 1}`;
      const done = completed.includes(lessonId);
      let state: 'done' | 'current' | 'locked';
      if (done) state = 'done';
      else if (!foundCurrent) {
        state = 'current';
        foundCurrent = true;
      } else state = 'locked';
      return { lessonId, lessonNumber: l + 1, words: lessonWords, state };
    });
    units.push({ unitNumber: u + 1, lessons });
  }

  return units;
}
