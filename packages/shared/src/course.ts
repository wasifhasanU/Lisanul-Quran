/**
 * How the course is laid out.
 *
 * Three levels. The first two are graded by what a word is and how often it
 * occurs; the third is arranged by what words are about:
 *
 *   Level 1   100 words — the particles and pronouns, and the core words a
 *             learner meets first, in units of ten
 *   Level 2    50 words — the commonest verbs with some basic nouns, in
 *             units of ten
 *   Level 3   the rest, in groups of twenty-five by subject
 *
 * The same description is used twice over: the import builds the database's
 * levels and units from it, and the learner's path reads those rows back, so
 * the portal and the app cannot drift apart. What a section is called lives
 * here in both languages; which word belongs where is decided by the import
 * and stored on the word, never guessed at by position.
 */

export interface CourseLevel {
  key: string;
  /** `levels.number` in the database, and the order along the path. */
  number: number;
  name_en: string;
  name_bn: string;
  /** How many words it holds; Level 3 takes whatever is left. */
  size: number | null;
  /** Words per unit inside it; Level 3's units are its subject groups. */
  unitSize: number | null;
}

export const COURSE_LEVELS: CourseLevel[] = [
  { key: 'level-1', number: 1, name_en: 'Level 1', name_bn: 'স্তর ১', size: 100, unitSize: 10 },
  { key: 'level-2', number: 2, name_en: 'Level 2', name_bn: 'স্তর ২', size: 50, unitSize: 10 },
  { key: 'level-3', number: 3, name_en: 'Level 3', name_bn: 'স্তর ৩', size: null, unitSize: null },
];

/** How many verbs Level 2 takes before it fills up with nouns. */
export const LEVEL_2_VERBS = 35;

/** A subject a word can be about. The order is the order they are taught in. */
export interface Subject {
  key: string;
  name_en: string;
  name_bn: string;
}

export const SUBJECTS: Subject[] = [
  { key: 'allah', name_en: 'Allah: His names & attributes', name_bn: 'আল্লাহ: তাঁর নাম ও গুণাবলি' },
  { key: 'faith', name_en: 'Faith', name_bn: 'ঈমান' },
  { key: 'knowledge', name_en: 'Knowledge & guidance', name_bn: 'জ্ঞান ও পথনির্দেশ' },
  { key: 'worship', name_en: 'Worship', name_bn: 'ইবাদত' },
  { key: 'akhirah', name_en: 'Akhirah', name_bn: 'আখিরাত' },
  { key: 'people', name_en: 'Prophets & people', name_bn: 'নবী-রাসূল ও মানুষ' },
  { key: 'family', name_en: 'Family & society', name_bn: 'পরিবার ও সমাজ' },
  { key: 'life', name_en: 'Life & creation', name_bn: 'জীবন ও সৃষ্টি' },
  { key: 'body', name_en: 'Body & senses', name_bn: 'দেহ ও ইন্দ্রিয়' },
  { key: 'nature', name_en: 'Nature', name_bn: 'প্রকৃতি' },
  { key: 'place', name_en: 'Time & place', name_bn: 'সময় ও স্থান' },
  { key: 'ethics', name_en: 'Ethics', name_bn: 'নৈতিকতা' },
  { key: 'speech', name_en: 'Speech & communication', name_bn: 'কথা ও যোগাযোগ' },
  { key: 'action', name_en: 'Actions & movement', name_bn: 'কাজ ও চলাচল' },
  { key: 'quantity', name_en: 'Quantity & comparison', name_bn: 'পরিমাণ ও তুলনা' },
  { key: 'everyday', name_en: 'Everyday words', name_bn: 'দৈনন্দিন শব্দ' },
];

export const SUBJECT_KEYS = SUBJECTS.map((s) => s.key);

/** Where a word's subject came from. Nothing is ever confirmed by the import. */
export type SubjectSource = 'corpus' | 'suggested';

/**
 * Subjects the course deliberately fills up to a full group, taking the next
 * words down the frequency list if it has to: a learner should meet the
 * vocabulary of prayer and of the hereafter in one piece, not in a handful.
 */
export const SUBJECTS_TO_FILL = ['allah', 'worship', 'akhirah'];

/** The size a subject group aims at, and the smallest one worth standing alone. */
export const GROUP_SIZE = 25;
export const SMALLEST_GROUP = 10;

/**
 * How many groups a subject's words make, and how big each is.
 *
 * A subject is split as evenly as its size allows rather than into full
 * twenty-fives with a remainder: 34 words make two groups of 17, not a group
 * of 25 and a tail of 9 that would have to be filed somewhere else. Below the
 * smallest group size there is only one group, however small.
 */
export function groupSizes(count: number): number[] {
  if (count <= 0) return [];
  if (count <= GROUP_SIZE) return [count];
  const groups = Math.ceil(count / GROUP_SIZE);
  const base = Math.floor(count / groups);
  const extra = count % groups;
  return Array.from({ length: groups }, (_, i) => base + (i < extra ? 1 : 0));
}

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;
const bangla = (value: number | string) =>
  String(value).replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)]!);

/**
 * What a subject's group is called: "Akhirah 1" and "আখিরাত ১".
 *
 * A subject with a single group is named without a number, since there is
 * nothing to tell it apart from.
 */
export function groupName(
  subject: Subject,
  number: number,
  groups: number,
): { name_en: string; name_bn: string } {
  if (groups <= 1) return { name_en: subject.name_en, name_bn: subject.name_bn };
  return {
    name_en: `${subject.name_en} ${number}`,
    name_bn: `${subject.name_bn} ${bangla(number)}`,
  };
}

/** A level or a unit's name in the language being learned. */
export function inLanguage(
  named: { name_en: string; name_bn: string },
  language: 'bn' | 'en',
): string {
  return language === 'bn' ? named.name_bn : named.name_en;
}
