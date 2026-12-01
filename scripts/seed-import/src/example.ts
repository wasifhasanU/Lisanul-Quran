import type { Ayah } from './parse/tanzil.ts';

/**
 * Picks the example ayah for a word: the shortest ayah containing it,
 * preferring surahs a learner is likely to already know.
 *
 * The preference is only a tie-break on ordering — the ayah itself always comes
 * from the Tanzil text, verbatim.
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
  /** The inflected form as it appears in the ayah, for highlighting. */
  surfaceForm: string;
  /**
   * True when the chosen occurrence is a complete written word. A word-by-word
   * meaning may only be taken from such an occurrence.
   */
  isWholeWord: boolean;
}

export function chooseExample(
  occurrences: readonly Occurrence[],
  ayahs: Map<string, Ayah>,
): ChosenExample | null {
  const candidates = occurrences
    .map((occurrence) => {
      const ayah = ayahs.get(`${occurrence.surah}:${occurrence.ayah}`);
      if (!ayah) return null;
      const surfaceForm = ayah.words[occurrence.word - 1];
      if (!surfaceForm) return null;
      return { occurrence, ayah, surfaceForm };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    // 1. An occurrence where the item is the whole written word wins outright.
    //    Anything else would attach a whole word's meaning to one piece of it.
    const wholeA = a.occurrence.isWholeWord ? 0 : 1;
    const wholeB = b.occurrence.isWholeWord ? 0 : 1;
    if (wholeA !== wholeB) return wholeA - wholeB;

    // 2. A well-known short surah wins.
    const knownA = isWellKnownShortSurah(a.occurrence.surah) ? 0 : 1;
    const knownB = isWellKnownShortSurah(b.occurrence.surah) ? 0 : 1;
    if (knownA !== knownB) return knownA - knownB;

    // 3. Then the shortest ayah.
    if (a.ayah.words.length !== b.ayah.words.length) {
      return a.ayah.words.length - b.ayah.words.length;
    }

    // 4. Then earliest, so the choice is stable across runs.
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
    isWholeWord: best.occurrence.isWholeWord,
  };
}
