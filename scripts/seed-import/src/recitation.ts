import { skeleton } from './forms.ts';
import type { Occurrence } from './example.ts';
import type { Ayah } from './parse/tanzil.ts';

/**
 * Where to find a recording of the word on the card.
 *
 * This is deliberately NOT the example ayah. The example is chosen to teach —
 * a short, familiar verse — and the word standing in that verse is usually
 * inflected: قَالَ is taught with 89:24, where the written word is يَقُولُ.
 * Playing that position plays "yaqūlu", so a learner hears a word that is not
 * the one in front of them.
 *
 * So the recitation is chosen on its own terms, by how the word is written:
 *
 *   1. an occurrence whose written word is exactly the card's Arabic;
 *   2. failing that, one that differs only in the final case vowel — قَوْمٌ
 *      and قَوْمٍ are the same word wearing the ending its sentence gave it;
 *   3. failing that, the closest form there is, flagged for an expert, because
 *      the learner will hear something other than what they are reading.
 *
 * Nothing is transformed on the way through: the comparison works on copies and
 * the stored Arabic keeps every mark it came with (CLAUDE.md rule 3).
 */

/** How well the recording matches the word on the card. */
export type FormMatch = 'exact' | 'case-ending' | 'closest';

export interface Recitation {
  surah: number;
  ayah: number;
  wordPosition: number;
  /** The written word at that position, as the Quran text has it. */
  surfaceForm: string;
  match: FormMatch;
}

/**
 * The marks an Arabic word wears on its last letter because of its place in
 * the sentence: the three short vowels, their tanween forms, and sukun.
 *
 * Shadda is not here. It belongs to the word itself — أَنَّ and أَن are two
 * words, not one word twice — so dropping it would merge them.
 */
function isCaseMark(codePoint: number): boolean {
  return (
    // tanween fath, tanween damm, tanween kasr, fatha, damma, kasra
    (codePoint >= 0x064b && codePoint <= 0x0650) || codePoint === 0x0652 // sukun
  );
}

/**
 * The word without the ending its sentence gave it, for comparison only.
 *
 * Only trailing marks go, and only marks: the letters are untouched, so this
 * can never turn one word into another by dropping a consonant.
 */
export function withoutCaseEnding(arabic: string): string {
  const characters = [...arabic];
  let end = characters.length;
  while (end > 0 && isCaseMark(characters[end - 1]!.codePointAt(0) ?? 0)) end -= 1;
  return characters.slice(0, end).join('');
}

/**
 * How far a written word is from the card's word, for the last resort only.
 *
 * Lower is closer. A word that has the card's word inside it — the same word
 * with the article or a conjunction attached — is as close as a non-match gets;
 * after that, the fewer letters differ in number, the better. It is a crude
 * ordering on purpose: every word that reaches this tier is flagged for an
 * expert, and the ordering only decides which imperfect recording is offered in
 * the meantime.
 */
function distanceFrom(cardArabic: string, surfaceForm: string): number {
  const core = withoutCaseEnding(cardArabic);
  const contains = surfaceForm.includes(core) ? 0 : 100;
  return contains + Math.abs(skeleton(surfaceForm).length - skeleton(cardArabic).length);
}

/** Which of the three tiers a written word falls into for this card. */
function tierOf(cardArabic: string, surfaceForm: string): FormMatch {
  if (surfaceForm === cardArabic) return 'exact';
  if (withoutCaseEnding(surfaceForm) === withoutCaseEnding(cardArabic)) return 'case-ending';
  return 'closest';
}

const TIER_ORDER: Record<FormMatch, number> = { exact: 0, 'case-ending': 1, closest: 2 };

/**
 * Picks where to record the word from, among the places the corpus puts it.
 *
 * `preferred` is the example's own position: when that position already matches
 * the card as well as any other, it is kept, so a word whose example was
 * already right does not move for nothing.
 */
export function chooseRecitation(
  cardArabic: string,
  occurrences: readonly Occurrence[],
  ayahs: Map<string, Ayah>,
  preferred?: { surah: number; ayah: number; word: number } | null,
): Recitation | null {
  const candidates = occurrences
    .map((occurrence) => {
      const ayah = ayahs.get(`${occurrence.surah}:${occurrence.ayah}`);
      const surfaceForm = ayah?.words[occurrence.word - 1];
      if (!surfaceForm) return null;
      return { occurrence, surfaceForm, tier: tierOf(cardArabic, surfaceForm) };
    })
    .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== null);

  if (candidates.length === 0) return null;

  const isPreferred = (occurrence: Occurrence) =>
    preferred !== undefined &&
    preferred !== null &&
    preferred.surah === occurrence.surah &&
    preferred.ayah === occurrence.ayah &&
    preferred.word === occurrence.word;

  candidates.sort((a, b) => {
    // 1. The closer the writing, the better the recording.
    const tier = TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
    if (tier !== 0) return tier;

    // 2. A recording of a whole written word, not of a word this one hides
    //    inside. The position addresses the whole written word either way, so
    //    an occurrence that is only a piece of it would play something longer.
    const wholeA = a.occurrence.isWholeWord ? 0 : 1;
    const wholeB = b.occurrence.isWholeWord ? 0 : 1;
    if (wholeA !== wholeB) return wholeA - wholeB;

    // 3. Among equals, the position the example already uses, so a word that
    //    was never wrong keeps the reference it had.
    const preferredA = isPreferred(a.occurrence) ? 0 : 1;
    const preferredB = isPreferred(b.occurrence) ? 0 : 1;
    if (preferredA !== preferredB) return preferredA - preferredB;

    // 4. Only reached in the "closest" tier: the nearest form there is.
    const distance =
      distanceFrom(cardArabic, a.surfaceForm) - distanceFrom(cardArabic, b.surfaceForm);
    if (distance !== 0) return distance;

    // 5. Earliest, so a rebuild chooses the same place every time.
    return (
      a.occurrence.surah - b.occurrence.surah ||
      a.occurrence.ayah - b.occurrence.ayah ||
      a.occurrence.word - b.occurrence.word
    );
  });

  const best = candidates[0]!;
  return {
    surah: best.occurrence.surah,
    ayah: best.occurrence.ayah,
    wordPosition: best.occurrence.word,
    surfaceForm: best.surfaceForm,
    match: best.tier,
  };
}

/** What an expert needs to be told when the recording is not the card's word. */
export function recitationWarning(cardArabic: string, recitation: Recitation): string | null {
  if (recitation.match !== 'closest') return null;
  return (
    `No verse writes this word as ${cardArabic}, so its audio plays ` +
    `${recitation.surfaceForm} from ${recitation.surah}:${recitation.ayah} ` +
    `(word ${recitation.wordPosition}) — the closest form the Quran has. ` +
    'A learner will hear something other than what the card shows. Please ' +
    'confirm the dictionary form, or say which verse should be heard instead.'
  );
}
