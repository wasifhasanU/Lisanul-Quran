import type { Occurrence } from './frequency.ts';
import type { Ayah } from './parse/tanzil.ts';
import type { WordTranslations } from './parse/qul.ts';

/**
 * Turning per-occurrence glosses into a word's meaning.
 *
 * A word-by-word translation describes one occurrence in one ayah, so قَالَ
 * reads "He will say" in one place and "he said" in another. Taking whichever
 * occurrence happened to be chosen as the example gives a meaning that is
 * accurate there and misleading on a vocabulary card.
 *
 * So every complete-word occurrence of the lemma votes, and the most common
 * gloss wins. Nothing is written here that no source said: the winner is
 * always a string that appeared in the source, and how many occurrences agreed
 * is recorded so an expert can judge it.
 */

/**
 * Removes the translator's bracketed scaffolding.
 *
 * Brackets are used two ways in these sources, and they need opposite
 * treatment:
 *
 *   "(is) of"        the bracket is an addition for the ayah  -> "of"
 *   "(are the) Verses"                                        -> "Verses"
 *   "[they]"         the bracket wraps the meaning itself     -> "they"
 *
 * So: drop bracketed sections when there is text outside them, and unwrap when
 * there is not. Only the brackets are editorial; the words are the source's.
 */
export function stripBracketed(text: string): string {
  const withoutSections = text
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (withoutSections.length > 0) return withoutSections;

  // Everything was bracketed, so the brackets were wrapping the meaning.
  const unwrapped = text
    .replace(/[()[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return unwrapped.length > 0 ? unwrapped : text.trim();
}

/** Arabic combining marks, stripped for COMPARISON only — never for storage. */
const COMBINING = /[ً-ٰٟۖ-ۭـ]/g;

/**
 * Compares two Arabic strings ignoring diacritics.
 *
 * Used only to ask "is this occurrence the lemma's own form?" The stored text
 * is never altered — stripping harakat is forbidden (CLAUDE.md rule 3) and
 * this touches a copy made for the comparison.
 */
export function sameSkeleton(a: string, b: string): boolean {
  return a.replace(COMBINING, '') === b.replace(COMBINING, '');
}

export interface Consensus {
  /** The gloss most occurrences gave, or null when no source had one. */
  meaning: string | null;
  /** How many occurrences were counted. */
  considered: number;
  /** How many gave the winning gloss. */
  agreeing: number;
  /** agreeing / considered, 0 when nothing was counted. */
  agreement: number;
  /** True when the occurrences used were the lemma's own written form. */
  fromLemmaForm: boolean;
}

export const EMPTY_CONSENSUS: Consensus = {
  meaning: null,
  considered: 0,
  agreeing: 0,
  agreement: 0,
  fromLemmaForm: false,
};

/**
 * The most common gloss across a lemma's complete-word occurrences.
 *
 * Occurrences written exactly as the lemma is written are preferred: for قَالَ
 * that keeps "he said" from being outvoted by the inflected forms around it.
 * When no occurrence matches the lemma's form, all complete-word occurrences
 * are used instead, and `fromLemmaForm` says which happened.
 */
export function consensusMeaning(
  occurrences: readonly Occurrence[],
  translations: WordTranslations,
  ayahs: Map<string, Ayah>,
  lemmaArabic: string,
): Consensus {
  const wholeWord = occurrences.filter((occurrence) => occurrence.isWholeWord);
  if (wholeWord.length === 0) return EMPTY_CONSENSUS;

  const matchesLemma = wholeWord.filter((occurrence) => {
    const ayah = ayahs.get(`${occurrence.surah}:${occurrence.ayah}`);
    const surface = ayah?.words[occurrence.word - 1];
    return surface !== undefined && sameSkeleton(surface, lemmaArabic);
  });

  const fromLemmaForm = matchesLemma.length > 0;
  const voting = fromLemmaForm ? matchesLemma : wholeWord;

  const votes = new Map<string, number>();
  let considered = 0;

  for (const occurrence of voting) {
    const gloss = translations.get(`${occurrence.surah}:${occurrence.ayah}:${occurrence.word}`);
    if (!gloss) continue;
    const cleaned = stripBracketed(gloss);
    if (!cleaned) continue;
    considered += 1;
    votes.set(cleaned, (votes.get(cleaned) ?? 0) + 1);
  }

  if (considered === 0) return { ...EMPTY_CONSENSUS, fromLemmaForm };

  // Most votes wins; ties break on the shorter gloss, which is usually the
  // plainer one, and then alphabetically so a rebuild gives the same answer.
  const [meaning, agreeing] = [...votes.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].length - b[0].length || a[0].localeCompare(b[0]),
  )[0]!;

  return {
    meaning,
    considered,
    agreeing,
    agreement: agreeing / considered,
    fromLemmaForm,
  };
}

/**
 * Below this, the occurrences disagreed enough that an expert should look.
 *
 * Low agreement usually means real polysemy rather than a bad gloss: مِن is
 * "from" in 40% of its occurrences and "of" in 29%, and both are right. At
 * half, most of Level 1 was flagged and the flag stopped being a signal, so
 * it sits at 30% — low enough that the genuinely contested words stand out.
 */
export const AGREEMENT_THRESHOLD = 0.3;

export function needsExpertEye(consensus: Consensus): boolean {
  return consensus.meaning !== null && consensus.agreement < AGREEMENT_THRESHOLD;
}
