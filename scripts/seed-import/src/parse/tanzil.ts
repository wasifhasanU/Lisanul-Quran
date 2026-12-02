import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR } from '../config.ts';
import { SOURCES } from '../sources.ts';

/**
 * Tanzil Uthmani text: one ayah per line, `surah|ayah|text`, with comment lines
 * starting with '#'. The text is used verbatim — never normalised or stripped
 * (CLAUDE.md rule 3, and Tanzil's own terms forbid changing it).
 *
 * One thing has to be undone, and it is not a change to the text. The file was
 * downloaded with Tanzil's "include bismillah in each sura" option, which
 * prepends the opening formula to the FIRST ayah of every surah but Al-Fatiha
 * (where it is ayah 1 in its own right) and At-Tawba (which has none). So the
 * line for 111:1 reads "bismi... tabbat yadā..." although 111:1 is "tabbat
 * yadā...". Two things go wrong if that is taken at face value:
 *
 *   - the ayah shown on a card is not the ayah, and
 *   - every word position in that ayah is four out, because the morphology
 *     corpus counts the words of the ayah and not of the formula. A word
 *     looked up by position lands on the wrong word, which is what made يَد
 *     resolve to ٱللَّهِ.
 *
 * The prefix is removed only where it is a prefix of a first ayah, and the
 * formula itself is never touched where it belongs: 1:1 is the formula, and
 * 27:30 quotes it mid-verse. The string is read from 1:1 rather than written
 * out here, so nothing about the Quran's text is typed into this repository.
 */

export interface Ayah {
  surah: number;
  ayah: number;
  text: string;
  /** Whitespace-separated words, in order, 1-indexed by position. */
  words: string[];
}

export const EXPECTED_AYAH_COUNT = 6236;

/**
 * The surahs whose first line genuinely starts with the opening formula: in
 * Al-Fatiha it is ayah 1, and At-Tawba does not open with it at all.
 */
function carriesPrependedBasmala(surah: number, ayah: number): boolean {
  return ayah === 1 && surah !== 1 && surah !== 9;
}

/**
 * A first ayah without the formula the download prepended to it.
 *
 * Only an exact prefix followed by a space is removed, and only from a first
 * ayah, so a verse that quotes the formula keeps it and a file downloaded
 * without the option passes through untouched.
 */
export function withoutPrependedBasmala(
  surah: number,
  ayah: number,
  text: string,
  basmala: string,
): string {
  if (!carriesPrependedBasmala(surah, ayah)) return text;
  const prefix = `${basmala} `;
  if (!text.startsWith(prefix)) return text;
  const rest = text.slice(prefix.length).trim();
  // An ayah that is nothing but the formula would mean the prefix is the ayah;
  // better to keep the line as it came than to leave an empty verse.
  return rest.length > 0 ? rest : text;
}

export function loadTanzil(): Map<string, Ayah> {
  const file = path.join(RAW_DIR, SOURCES.tanzil.file);
  const raw = fs.readFileSync(file, 'utf8');

  const lines: Array<{ surah: number; ayah: number; text: string }> = [];
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const parts = trimmed.split('|');
    if (parts.length < 3) continue;

    const surah = Number(parts[0]);
    const ayah = Number(parts[1]);
    const text = parts.slice(2).join('|');
    if (!Number.isInteger(surah) || !Number.isInteger(ayah)) continue;

    lines.push({ surah, ayah, text });
  }

  // 1:1 is the opening formula itself, which is how the prefix is recognised
  // without writing any Quranic text into this file.
  const basmala = lines.find((line) => line.surah === 1 && line.ayah === 1)?.text;
  if (!basmala) {
    throw new Error('Tanzil file has no 1:1. Refusing to build from an unrecognisable text.');
  }

  const ayahs = new Map<string, Ayah>();
  for (const { surah, ayah, text } of lines) {
    const own = withoutPrependedBasmala(surah, ayah, text, basmala);
    ayahs.set(`${surah}:${ayah}`, {
      surah,
      ayah,
      text: own,
      words: own.split(/\s+/).filter(Boolean),
    });
  }

  if (ayahs.size !== EXPECTED_AYAH_COUNT) {
    throw new Error(
      `Tanzil file has ${ayahs.size} ayahs, expected ${EXPECTED_AYAH_COUNT}. ` +
        'Refusing to build from a truncated or altered Quran text.',
    );
  }

  return ayahs;
}
