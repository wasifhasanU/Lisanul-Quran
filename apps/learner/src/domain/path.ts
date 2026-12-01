import { lessonsFor, WORDS_PER_LESSON } from './lesson.ts';
import type { LearnerWord } from '../data/types.ts';

/**
 * The path map: published words grouped into units of ten and lessons of five,
 * in the order experts gave them.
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
export function planPath(words: readonly LearnerWord[], completed: readonly string[]): UnitPlan[] {
  const ordered = [...words].sort((a, b) => a.sort_order - b.sort_order);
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
