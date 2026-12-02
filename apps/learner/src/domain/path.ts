import { sectionName, sectionsFor, type CourseSection } from '@lisanul/shared';
import { lessonsFor, WORDS_PER_LESSON } from './lesson.ts';
import { orderForLearning } from './teachable.ts';
import type { LearnerWord, Language } from '../data/types.ts';

/**
 * The path map: the course laid out in named sections, units and lessons.
 *
 * The shape comes from the shared course plan — Level 1, Level 2, then groups
 * of twenty-five — so a learner sees the same divisions the experts work in.
 * What goes in them is the teaching order, which leads with complete words and
 * spreads the function words out; it is not the raw frequency order the import
 * files words by, so a word's section here is its place in the course rather
 * than its place in a word list.
 *
 * Only words with a meaning in the learner's language appear at all — the rest
 * are not yet teachable and wait for an expert in the portal.
 *
 * Exactly one lesson is "current" — the first unfinished one. Everything after
 * it is locked, so there is always one obvious next step (CLAUDE.md rule 4).
 */
export interface UnitPlan {
  /** Numbered within its section, so Level 2 starts again at Unit 1. */
  unitNumber: number;
  lessons: Array<{
    lessonId: string;
    lessonNumber: number;
    words: LearnerWord[];
    state: 'done' | 'current' | 'locked';
  }>;
}

export interface SectionPlan {
  key: string;
  /** "Level 1" or "স্তর ১", in the language being learned. */
  name: string;
  kind: CourseSection['kind'];
  units: UnitPlan[];
}

/**
 * A lesson's id, which is also the key its completion is recorded under.
 *
 * It counts straight through the course in the scheme the app has always
 * used — ten words to a unit, five to a lesson — and deliberately ignores the
 * sections above it. Lesson ids are stored in a learner's progress, so they
 * have to mean the same thing after the course is rearranged as before it:
 * re-numbering them to match the new sections would quietly mark every
 * finished lesson unfinished.
 */
export function lessonIdAt(lessonIndex: number): string {
  const LESSONS_PER_UNIT = 2;
  return (
    `unit-${Math.floor(lessonIndex / LESSONS_PER_UNIT) + 1}` +
    `-lesson-${(lessonIndex % LESSONS_PER_UNIT) + 1}`
  );
}

export function planPath(
  words: readonly LearnerWord[],
  completed: readonly string[],
  language: Language,
): SectionPlan[] {
  const ordered = orderForLearning(words, language);
  const sections: SectionPlan[] = [];

  let taken = 0;
  let lessonIndex = 0;
  let foundCurrent = false;

  for (const section of sectionsFor(ordered.length)) {
    const inSection = ordered.slice(taken, taken + section.size);
    taken += section.size;
    if (inSection.length === 0) break;

    const units: UnitPlan[] = [];
    for (let u = 0; u * section.unitSize < inSection.length; u++) {
      const unitWords = inSection.slice(u * section.unitSize, (u + 1) * section.unitSize);
      const lessons = lessonsFor(unitWords, WORDS_PER_LESSON).map((lessonWords, l) => {
        const lessonId = lessonIdAt(lessonIndex);
        lessonIndex += 1;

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

    sections.push({
      key: section.key,
      name: sectionName(section, language),
      kind: section.kind,
      units,
    });
  }

  return sections;
}
