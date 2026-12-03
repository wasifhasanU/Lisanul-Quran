import { inLanguage } from '@lisanul/shared';
import { lessonsFor, WORDS_PER_LESSON } from './lesson.ts';
import { isTeachable } from './teachable.ts';
import type { LearnerWord, Language } from '../data/types.ts';

/**
 * The path map: the course as the experts arranged it.
 *
 * Every word carries the level and unit it belongs to, so the path is read
 * from the database rather than worked out from a position in a list. Level 1
 * and Level 2 are numbered units of ten; Level 3's units are its subject
 * groups — Akhirah, Worship, Prophets & people — and each is named in the
 * language being learned.
 *
 * Only words with a meaning in that language appear: the rest are not yet
 * teachable and wait for an expert in the portal.
 *
 * Exactly one lesson is "current" — the first unfinished one — so there is
 * always one obvious next step (CLAUDE.md rule 4).
 */
export interface UnitPlan {
  unitNumber: number;
  /** "Unit 3", or the name of the subject group. */
  name: string;
  lessons: Array<{
    lessonId: string;
    lessonNumber: number;
    words: LearnerWord[];
    state: 'done' | 'current' | 'locked';
  }>;
}

export interface SectionPlan {
  levelNumber: number;
  /** "Level 1" / "স্তর ১". */
  name: string;
  units: UnitPlan[];
}

/**
 * A lesson's id. It names the place in the course, so it is stable as long as
 * the course is, and it is only half the story: whether a lesson is finished
 * is worked out from the words themselves (see `planPath`), which survives
 * the course being rearranged under a learner's feet.
 */
export function lessonIdFor(levelNumber: number, unitNumber: number, lesson: number): string {
  return `level-${levelNumber}-unit-${unitNumber}-lesson-${lesson}`;
}

/** Words that have no level or unit yet, kept at the end rather than dropped. */
const UNPLACED = Number.MAX_SAFE_INTEGER;

export function planPath(
  words: readonly LearnerWord[],
  completed: readonly string[],
  language: Language,
  learned: ReadonlySet<string> = new Set(),
): SectionPlan[] {
  const teachable = words.filter((word) => isTeachable(word, language));

  const levels = new Map<number, LearnerWord[]>();
  for (const word of teachable) {
    const level = word.placement?.levelNumber ?? UNPLACED;
    const list = levels.get(level);
    if (list) list.push(word);
    else levels.set(level, [word]);
  }

  const finished = new Set(completed);
  let foundCurrent = false;
  const sections: SectionPlan[] = [];

  for (const levelNumber of [...levels.keys()].sort((a, b) => a - b)) {
    const inLevel = levels.get(levelNumber)!;

    const units = new Map<number, LearnerWord[]>();
    for (const word of inLevel) {
      const unit = word.placement?.unitNumber ?? 1;
      const list = units.get(unit);
      if (list) list.push(word);
      else units.set(unit, [word]);
    }

    const plans: UnitPlan[] = [];
    for (const unitNumber of [...units.keys()].sort((a, b) => a - b)) {
      const unitWords = units.get(unitNumber)!.sort((a, b) => a.sort_order - b.sort_order);
      const placement = unitWords[0]?.placement;

      const lessons = lessonsFor(unitWords, WORDS_PER_LESSON).map((lessonWords, index) => {
        const lessonId = lessonIdFor(levelNumber, unitNumber, index + 1);

        // A lesson counts as finished either because it was finished under
        // this id, or because every word in it is already in the learner's
        // word bank. The second is what carries progress across a change to
        // the course: the words a learner knows are theirs, whatever lesson
        // happens to hold them now.
        const done =
          finished.has(lessonId) ||
          (learned.size > 0 && lessonWords.every((w) => learned.has(w.id)));

        let state: 'done' | 'current' | 'locked';
        if (done) state = 'done';
        else if (!foundCurrent) {
          state = 'current';
          foundCurrent = true;
        } else state = 'locked';

        return { lessonId, lessonNumber: index + 1, words: lessonWords, state };
      });

      plans.push({
        unitNumber,
        name: placement ? inLanguage(toNamed(placement.unitName), language) : `${unitNumber}`,
        lessons,
      });
    }

    const placement = inLevel[0]?.placement;
    sections.push({
      levelNumber,
      name: placement ? inLanguage(toNamed(placement.levelName), language) : '',
      units: plans,
    });
  }

  return sections;
}

/** The app keeps names as `{ bn, en }`; the shared helper reads `name_bn`. */
function toNamed(name: { bn: string; en: string }): { name_bn: string; name_en: string } {
  return { name_bn: name.bn, name_en: name.en };
}
