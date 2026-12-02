import { formMatch, type FormMatch } from '@lisanul/shared/arabic';
import type { Ayah } from './parse/tanzil.ts';

/**
 * Picks the example ayah for a word.
 *
 * Two things are being balanced. An example should be easy — short, and from a
 * surah the learner is likely to have heard — and it should show the word they
 * are being taught. The second comes first: قَالَ illustrated with 109:1 shows
 * قُلْ, and a learner who cannot yet read is simply being taught the wrong
 * word.
 *
 * So the ayahs that write the word as the card writes it are considered first
 * (exactly, or differing only in the final case vowel, which is the same word
 * wearing the ending its sentence gave it), and the short, familiar one among
 * those wins. Only if no ayah writes it that way does an inflected form get
 * used — and then the card says so, rather than letting the highlighted word
 * pass for the card's word.
 *
 * The preferences are only an ordering. The ayah itself always comes from the
 * Tanzil text, verbatim.
 */

/** Al-Fatiha and juz 'amma: the surahs most Bangladeshi learners memorise first. */
export function isWellKnownShortSurah(surah: number): boolean {
  return surah === 1 || surah >= 78;
}

export interface Occurrence {
  surah: number;
  ayah: number;
  word: number;
  /** True when the segment is the entire written word at that position. */
  isWholeWord: boolean;
}

export interface ChosenExample {
  surah: number;
  ayah: number;
  wordPosition: number;
  text: string;
  /** The form as it appears in the ayah, for highlighting. */
  surfaceForm: string;
  /** How that form compares with the word on the card. */
  match: FormMatch;
  /**
   * True when the chosen occurrence is a complete written word. A word-by-word
   * meaning may only be taken from such an occurrence.
   */
  isWholeWord: boolean;
}

const TIER_ORDER: Record<FormMatch, number> = { exact: 0, 'case-ending': 1, closest: 2 };

/** Both matching tiers are "shows the card's word"; only `closest` is not. */
function showsTheCardsWord(match: FormMatch): number {
  return match === 'closest' ? 1 : 0;
}

export function chooseExample(
  cardArabic: string,
  occurrences: readonly Occurrence[],
  ayahs: Map<string, Ayah>,
): ChosenExample | null {
  const candidates = occurrences
    .map((occurrence) => {
      const ayah = ayahs.get(`${occurrence.surah}:${occurrence.ayah}`);
      if (!ayah) return null;
      const surfaceForm = ayah.words[occurrence.word - 1];
      if (!surfaceForm) return null;
      return { occurrence, ayah, surfaceForm, match: formMatch(cardArabic, surfaceForm) };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    // 1. An ayah that writes the word as the card does. A final case vowel is
    //    not a difference a learner needs told about; a different stem is.
    const shows = showsTheCardsWord(a.match) - showsTheCardsWord(b.match);
    if (shows !== 0) return shows;

    // 2. An occurrence where the item is the whole written word wins outright.
    //    Anything else would attach a whole word's meaning to one piece of it.
    const wholeA = a.occurrence.isWholeWord ? 0 : 1;
    const wholeB = b.occurrence.isWholeWord ? 0 : 1;
    if (wholeA !== wholeB) return wholeA - wholeB;

    // 3. A well-known short surah wins.
    const knownA = isWellKnownShortSurah(a.occurrence.surah) ? 0 : 1;
    const knownB = isWellKnownShortSurah(b.occurrence.surah) ? 0 : 1;
    if (knownA !== knownB) return knownA - knownB;

    // 4. Then the shortest ayah.
    if (a.ayah.words.length !== b.ayah.words.length) {
      return a.ayah.words.length - b.ayah.words.length;
    }

    // 5. Between two equally easy ayahs, the one spelled exactly as the card.
    const tier = TIER_ORDER[a.match] - TIER_ORDER[b.match];
    if (tier !== 0) return tier;

    // 6. Then earliest, so the choice is stable across runs.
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
    text: best.ayah.text,
    surfaceForm: best.surfaceForm,
    match: best.match,
    isWholeWord: best.occurrence.isWholeWord,
  };
}
