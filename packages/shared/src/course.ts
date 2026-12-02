/**
 * How the taught words are divided up.
 *
 * The course runs in frequency order, and the shape of it is fixed:
 *
 *   Level 1     the first 100 words, in units of ten
 *   Level 2     the next 50, in units of ten
 *   Group 3.1…  the rest, 25 words at a time
 *
 * The same plan is used twice over. The import builds the database's levels
 * and units from it, so the portal's queue is organised the way the course is;
 * the learner app lays its path out by it, so a learner sees the same named
 * sections. Keeping one description means the two cannot drift apart.
 *
 * What a section does NOT decide is which word goes where: that is the
 * teaching order, which the app works out for itself, and the import's
 * frequency order. A section is a window onto whatever order it is given.
 */

export interface CourseSection {
  /** Stable key, used to join the plan to the database's levels. */
  key: string;
  kind: 'level' | 'group';
  /** `levels.number` in the database, and the order along the path. */
  number: number;
  name_en: string;
  name_bn: string;
  /** How many words the section holds when it is full. */
  size: number;
  /** How many words make a unit inside it. */
  unitSize: number;
}

/** The two numbered levels the course opens with. */
const LEVEL_SIZES = [100, 50] as const;
/** Everything after them comes in groups of this many. */
export const GROUP_SIZE = 25;
/** Words per unit inside a numbered level. */
export const UNIT_SIZE = 10;
/** The group numbering continues under heading 3: Group 3.1, 3.2, and so on. */
const GROUP_HEADING = 3;
/** Where group numbers start in `levels.number`, leaving the levels 1 and 2. */
const GROUP_NUMBER_BASE = 30;

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

/** A number as Bangla writes it. Kept here so section names need no caller. */
function bangla(value: number | string): string {
  return String(value).replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)]!);
}

/**
 * The sections needed to hold `wordCount` words.
 *
 * Groups carry on past the fourteenth as the course grows, so extending the
 * import is a matter of importing more words, not of editing this list. A
 * section that is only partly filled still appears — a learner should see
 * where they are in the course, not only where it ends.
 */
export function sectionsFor(wordCount: number): CourseSection[] {
  const sections: CourseSection[] = [];
  let placed = 0;

  for (const [index, size] of LEVEL_SIZES.entries()) {
    if (placed >= wordCount) return sections;
    const number = index + 1;
    sections.push({
      key: `level-${number}`,
      kind: 'level',
      number,
      name_en: `Level ${number}`,
      name_bn: `স্তর ${bangla(number)}`,
      size,
      unitSize: UNIT_SIZE,
    });
    placed += size;
  }

  for (let group = 1; placed < wordCount; group++) {
    sections.push({
      key: `group-${GROUP_HEADING}-${group}`,
      kind: 'group',
      number: GROUP_NUMBER_BASE + group,
      name_en: `Group ${GROUP_HEADING}.${group}`,
      name_bn: `গ্রুপ ${bangla(GROUP_HEADING)}.${bangla(group)}`,
      size: GROUP_SIZE,
      // A group is one unit: 25 words, five lessons, no sub-heading.
      unitSize: GROUP_SIZE,
    });
    placed += GROUP_SIZE;
  }

  return sections;
}

/** The section a word sits in, by its position in the course, 0-based. */
export function sectionAt(sections: readonly CourseSection[], index: number): CourseSection | null {
  let start = 0;
  for (const section of sections) {
    if (index < start + section.size) return section;
    start += section.size;
  }
  return null;
}

/** Where a section begins, counted in words from the start of the course. */
export function sectionStart(sections: readonly CourseSection[], key: string): number {
  let start = 0;
  for (const section of sections) {
    if (section.key === key) return start;
    start += section.size;
  }
  return -1;
}

/** The section's name in the language being learned. */
export function sectionName(section: CourseSection, language: 'bn' | 'en'): string {
  return language === 'bn' ? section.name_bn : section.name_en;
}
