import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR } from '../config.ts';
import { SOURCES } from '../sources.ts';

/**
 * Tanzil Uthmani text: one ayah per line, `surah|ayah|text`, with comment lines
 * starting with '#'. The text is used verbatim — never normalised or stripped
 * (CLAUDE.md rule 3, and Tanzil's own terms forbid changing it).
 */

export interface Ayah {
  surah: number;
  ayah: number;
  text: string;
  /** Whitespace-separated words, in order, 1-indexed by position. */
  words: string[];
}

export const EXPECTED_AYAH_COUNT = 6236;

export function loadTanzil(): Map<string, Ayah> {
  const file = path.join(RAW_DIR, SOURCES.tanzil.file);
  const raw = fs.readFileSync(file, 'utf8');

  const ayahs = new Map<string, Ayah>();
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const parts = trimmed.split('|');
    if (parts.length < 3) continue;

    const surah = Number(parts[0]);
    const ayah = Number(parts[1]);
    const text = parts.slice(2).join('|');
    if (!Number.isInteger(surah) || !Number.isInteger(ayah)) continue;

    ayahs.set(`${surah}:${ayah}`, {
      surah,
      ayah,
      text,
      words: text.split(/\s+/).filter(Boolean),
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
