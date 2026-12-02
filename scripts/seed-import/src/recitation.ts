import { formMatch, withoutCaseEnding, type FormMatch } from '@lisanul/shared/arabic';
import { skeleton } from './forms.ts';
import type { Occurrence } from './example.ts';
import type { Ayah } from './parse/tanzil.ts';

/**
 * Where to find a recording of the word on the card.
 *
 * This is deliberately NOT the example ayah. The example is chosen to teach,
 * and although it now prefers a verse that writes the word as the card does,
 * it cannot always have one: for a word like عَبَدَ the nearest thing is
 * نَعْبُدُ. Where the example falls back, playing its position would play a
 * word the learner is not being taught, so the recitation is looked for
 * separately and may come from another verse entirely.
 *
 * So the recitation is chosen on its own terms, by how the word is written —
 * exactly, then differing only in the final case vowel, then the closest form
 * there is, which is flagged for an expert because the learner will hear
 * something other than what they are reading. The three tiers are the shared
 * ones in @lisanul/shared/arabic, which the example ayah is chosen by too.
 *
 * Nothing is transformed on the way through: the comparison works on copies and
 * the stored Arabic keeps every mark it came with (CLAUDE.md rule 3).
 */

export interface Recitation {
  surah: number;
  ayah: number;
  wordPosition: number;
  /** The written word at that position, as the Quran text has it. */
  surfaceForm: string;
  match: FormMatch;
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
      return { occurrence, surfaceForm, tier: formMatch(cardArabic, surfaceForm) };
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
