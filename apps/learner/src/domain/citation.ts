import type { Surah } from '@lisanul/shared';
import { digits } from '../copy.ts';
import type { Language } from '../data/types.ts';

/**
 * Citing an example ayah: "Al-Ikhlas 112:2", "আল-ইখলাস ১১২:২".
 *
 * The Bangla name of a surah has no source — nothing on QUL names the surahs
 * in Bengali — so it is empty in the database until an expert writes it in the
 * portal. Until then a Bangla learner is shown the Latin name, which is a real
 * name from a real source, rather than a transliteration invented here
 * (CLAUDE.md rule 1). The moment an expert fills `name_bn`, this starts using
 * it with no further change.
 */

/** The name to show for a surah, or null when the app has no name for it. */
export function surahName(surah: Surah | undefined, language: Language): string | null {
  if (!surah) return null;
  const bangla = surah.name_bn?.trim();
  if (language === 'bn' && bangla) return bangla;
  // The plain spelling reads better on a card than the diacritic one.
  return surah.name_simple.trim() || surah.name_latin.trim() || null;
}

/**
 * The citation line under an example ayah.
 *
 * With no name — before the surah names are imported, or offline on a device
 * that never had them — it falls back to the word for "Surah" and the numbers,
 * which is what the card said before names existed.
 */
export function citeAyah(
  surah: Surah | undefined,
  surahNumber: number,
  ayahNumber: number,
  language: Language,
): string {
  const numbers = `${digits(surahNumber, language)}:${digits(ayahNumber, language)}`;
  const name = surahName(surah, language);
  if (name) return `${name} ${numbers}`;
  return `${language === 'bn' ? 'সূরা' : 'Surah'} ${numbers}`;
}
