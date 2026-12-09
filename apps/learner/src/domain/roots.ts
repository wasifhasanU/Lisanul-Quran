import type { LearnerWord } from '../data/types.ts';

/**
 * The root collection book (spec 3.8).
 *
 * Arabic builds words from three-letter roots, so a learner who has met كِتَاب
 * and كَتَبَ has met two members of one family — and the fourth end goal is to
 * see that for themselves, across surahs, without being told each time.
 *
 * A family is a page of the book. Its words come from the course in the order
 * they are taught, and the ones not yet met are left as empty slots: the page
 * shows that there is more of this family to come without teaching it early or
 * naming it out of turn.
 *
 * The roots themselves come from the corpus by way of `words.root`; a word
 * whose root no source gave has none here either, and is counted rather than
 * filed under a guess (CLAUDE.md rule 1).
 */

/** A word of the family, and whether the learner has met it yet. */
export interface FamilyWord {
  word: LearnerWord;
  met: boolean;
}

export interface RootFamily {
  /** The root as the source gave it: Arabic letters, no harakat to strip. */
  root: string;
  /** Every word of the family in the course, in the order they are taught. */
  words: FamilyWord[];
  /** How many of them the learner has met. */
  learned: number;
}

export interface RootBook {
  /** Families with at least one word met, fullest first. */
  met: RootFamily[];
  /** Families the journey has not reached yet. Not listed: not yet theirs. */
  waiting: number;
  /** Words met whose root no source has recorded. */
  rootless: number;
}

export function rootBook(words: readonly LearnerWord[], learnedIds: ReadonlySet<string>): RootBook {
  const families = new Map<string, LearnerWord[]>();
  let rootless = 0;

  for (const word of words) {
    const root = word.root?.trim() ?? '';
    if (root === '') {
      if (learnedIds.has(word.id)) rootless += 1;
      continue;
    }
    const family = families.get(root);
    if (family) family.push(word);
    else families.set(root, [word]);
  }

  const met: RootFamily[] = [];
  let waiting = 0;

  for (const [root, family] of families) {
    const inOrder = [...family]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((word) => ({ word, met: learnedIds.has(word.id) }));
    const learned = inOrder.filter((one) => one.met).length;
    if (learned === 0) {
      waiting += 1;
      continue;
    }
    met.push({ root, words: inOrder, learned });
  }

  // Fullest first: the pages with the most of the family filled in, then the
  // bigger families, then in a settled order so the book never reshuffles
  // itself between two looks at it.
  met.sort(
    (a, b) =>
      b.learned - a.learned || b.words.length - a.words.length || a.root.localeCompare(b.root),
  );

  return { met, waiting, rootless };
}

/** How many words in all the met families hold, for the line under the title. */
export function wordsInFamilies(met: readonly RootFamily[]): number {
  return met.reduce((sum, family) => sum + family.learned, 0);
}
