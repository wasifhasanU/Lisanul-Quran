import { meaningIn, type LearnerWord, type Language } from '../data/types.ts';

/**
 * Which words may be taught, and in what order.
 *
 * Two rules drive this:
 *
 * 1. A word with no meaning in the learner's chosen language cannot be taught.
 *    You cannot ask someone to pick the meaning of a word that has none, and a
 *    word with no meaning is useless as a distractor too. Those words stay in
 *    the database and in the portal's review queue — they are missing content,
 *    not deleted content — they are simply never shown to a learner.
 *
 * 2. Frequency order alone puts the attached prefixes first, because they are
 *    the commonest things in the text. That makes a terrible first lesson. So
 *    the course leads with complete, high-frequency words and spreads the
 *    function words through the units.
 */

/** A word is teachable when it has a meaning in the language being learned. */
export function isTeachable(word: LearnerWord, language: Language): boolean {
  return meaningIn(word, language) !== null;
}

/**
 * Teachable words, with duplicate written forms removed.
 *
 * The corpus distinguishes مَا the pronoun from مَا the particle. They look
 * identical on a card, so showing both would produce a quiz with two options a
 * learner cannot tell apart. The more frequent one is kept; an expert can merge
 * them properly in the portal.
 */
export function teachableWords(words: readonly LearnerWord[], language: Language): LearnerWord[] {
  const byForm = new Map<string, LearnerWord>();

  for (const word of words) {
    if (!isTeachable(word, language)) continue;
    const existing = byForm.get(word.arabic);
    if (!existing || (word.quran_count ?? 0) > (existing.quran_count ?? 0)) {
      byForm.set(word.arabic, word);
    }
  }

  return [...byForm.values()];
}

/** Nouns and verbs carry meaning on their own; particles and pronouns glue. */
export function isContentWord(word: LearnerWord): boolean {
  return word.word_type === 'noun' || word.word_type === 'verb';
}

/** How many content words open the course before function words join in. */
export const LEAD_CONTENT_WORDS = 5;

/**
 * The teaching order.
 *
 * Opens with the most frequent complete words — the ones worth knowing first
 * and the ones that make sense on a card. After that, content and function
 * words are merged proportionally, so particles arrive steadily across the
 * units instead of arriving all at once.
 */
export function orderForLearning(
  words: readonly LearnerWord[],
  language: Language,
  leadCount = LEAD_CONTENT_WORDS,
): LearnerWord[] {
  const byFrequency = (a: LearnerWord, b: LearnerWord) =>
    (b.quran_count ?? 0) - (a.quran_count ?? 0) || a.sort_order - b.sort_order;

  const teachable = teachableWords(words, language);
  const content = teachable.filter(isContentWord).sort(byFrequency);
  const functionWords = teachable.filter((word) => !isContentWord(word)).sort(byFrequency);

  const lead = content.slice(0, leadCount);
  const restContent = content.slice(leadCount);
  const ordered = [...lead];

  // Proportional merge: whichever list has fallen further behind its share
  // contributes the next word, so both run out at roughly the same point.
  let c = 0;
  let f = 0;
  const total = restContent.length + functionWords.length;

  for (let i = 0; i < total; i++) {
    if (f >= functionWords.length) {
      ordered.push(restContent[c++]!);
      continue;
    }
    if (c >= restContent.length) {
      ordered.push(functionWords[f++]!);
      continue;
    }
    const contentProgress = c / restContent.length;
    const functionProgress = f / functionWords.length;
    if (contentProgress <= functionProgress) ordered.push(restContent[c++]!);
    else ordered.push(functionWords[f++]!);
  }

  return ordered;
}
