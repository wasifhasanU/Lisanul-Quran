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

/**
 * Marks that say how a word is recited rather than which word it is: the
 * Quranic annotation range, and tatweel, which only stretches the line.
 *
 * Written as code points rather than a character class: a class of combining
 * marks is unreadable in an editor and easy to get wrong.
 */
function isRecitationMark(codePoint: number): boolean {
  return codePoint === 0x0640 || (codePoint >= 0x06d6 && codePoint <= 0x06ed);
}

/** Alef, however it is written: plain, wasla, or the superscript one. */
function isAlef(codePoint: number): boolean {
  return codePoint === 0x0671 || codePoint === 0x0670;
}

/**
 * One spelling for a word, so that two spellings of the same word agree.
 *
 * Decomposed first, so آ written as a single character and as alef + madda
 * come out alike; then the recitation marks go, and the two alefs that are
 * really alef — wasla (ٱ) and the superscript one (ٰ) — are written plainly.
 * Not one vowel is touched: telling the vowels apart is the whole point.
 *
 * Nothing here is ever stored. The comparison works on a copy and the text
 * keeps every mark it came with (CLAUDE.md rule 3).
 */
function spelling(arabic: string): string {
  let out = '';
  for (const character of arabic.normalize('NFD')) {
    const code = character.codePointAt(0) ?? 0;
    if (isRecitationMark(code)) continue;
    out += isAlef(code) ? '\u0627' : character;
  }
  return out;
}

/**
 * The word without the vowel its sentence put on the last letter.
 *
 * A noun wears a different ending in every sentence — كِتَابٌ, كِتَابٍ,
 * كِتَابًا are one word — so the ending cannot be allowed to split it. What
 * must not be dropped is the shadda, which belongs to the word itself.
 *
 * The final marks are taken as a cluster rather than one character at a time,
 * because decomposing puts the vowel before the shadda: رَبِّ ends ب ِ ّ, so
 * looking only at the last character finds the shadda and stops, and رَبّ
 * would never match its own form in the Quran.
 */
function withoutFinalVowel(arabic: string): string {
  let word = arabic;
  for (;;) {
    // An accusative written on its carrying alef: لَيْلًا is لَيْل.
    const carried = /\u064b[\u0627\u0649]$/u.exec(word);
    if (carried) {
      word = word.slice(0, carried.index);
      continue;
    }
    const cluster = /[\u064b-\u0652]+$/u.exec(word);
    if (!cluster) return word;
    const shadda = [...cluster[0]].filter((mark) => mark === '\u0651').join('');
    const next = word.slice(0, cluster.index) + shadda;
    if (next === word) return word;
    word = next;
  }
}

/**
 * Is this occurrence the word the card teaches, vowel for vowel?
 *
 * The comparison this replaced ignored every mark, so قُتِلَ ("was killed")
 * answered yes for قَتَلَ ("he killed") and, being the commoner of the two,
 * won the vote and put its pronunciation on the card. The vowels inside a word
 * are what tell an active verb from a passive one, so they have to match; only
 * the ending, which grammar decides, and the orthography above are set aside.
 */
export function sameWrittenWord(a: string, b: string): boolean {
  return withoutFinalVowel(spelling(a)) === withoutFinalVowel(spelling(b));
}

/** One of the glosses the source gave, and how many occurrences gave it. */
export interface Candidate {
  meaning: string;
  votes: number;
}

export interface Consensus {
  /** The gloss most occurrences gave, or null when no source had one. */
  meaning: string | null;
  /**
   * Every gloss the source gave for these occurrences, commonest first. The
   * winner is the first of them; the rest are what else the source said, which
   * is what lets a caller take a different one for a reason it can state.
   */
  candidates: Candidate[];
  /** How many occurrences were counted. */
  considered: number;
  /** How many gave the winning gloss. */
  agreeing: number;
  /** agreeing / considered, 0 when nothing was counted. */
  agreement: number;
  /**
   * True when the occurrences that voted were written exactly as the card
   * writes the word. False means the Quran never writes it that way and the
   * gloss comes from its other forms — which is worth knowing, and worth
   * saying to an expert.
   */
  fromLemmaForm: boolean;
}

export const EMPTY_CONSENSUS: Consensus = {
  meaning: null,
  candidates: [],
  considered: 0,
  agreeing: 0,
  agreement: 0,
  fromLemmaForm: false,
};

/**
 * The most common gloss across a lemma's complete-word occurrences.
 *
 * Occurrences written exactly as the lemma is written — vowels and all — are
 * preferred: for قَالَ that keeps "he said" from being outvoted by the
 * inflected forms around it, and for قَتَلَ it keeps the passive قُتِلَ out
 * of the vote entirely.
 *
 * When no occurrence is written that way, all complete-word occurrences are
 * used instead and `fromLemmaForm` is false. The caller decides what that is
 * good enough for: a meaning drawn from another form of the word still tells a
 * learner what the word means, while a pronunciation drawn from another form
 * is simply the wrong word spoken aloud.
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
    return surface !== undefined && sameWrittenWord(surface, lemmaArabic);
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
  const ranked = [...votes.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length || a[0].localeCompare(b[0]))
    .map(([meaning, count]) => ({ meaning, votes: count }));
  const [{ meaning, votes: agreeing }] = ranked as [Candidate, ...Candidate[]];

  return {
    meaning,
    candidates: ranked,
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
