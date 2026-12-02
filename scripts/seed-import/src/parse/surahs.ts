import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR } from '../config.ts';
import { SOURCES } from '../sources.ts';
import { describeShape } from './ayah.ts';

/**
 * The names of the 114 surahs.
 *
 * QUL's resource gives each surah's Arabic name and a Latin spelling of it. It
 * has no Bangla: nothing on QUL names the surahs in Bengali, at any level. So
 * `name_bn` is imported empty for an expert to write in the portal, and until
 * someone does, a Bangla learner is shown the Latin name. Writing those 114
 * names here would be transliterating by hand, which is exactly what
 * CLAUDE.md rule 1 forbids.
 */

export interface SeedSurah {
  number: number;
  /** The surah's name in Arabic script, with its harakat as the source gives it. */
  name_arabic: string;
  /** The Latin spelling, e.g. "Al-'Ikhlāş". */
  name_latin: string;
  /** The plainer Latin spelling, e.g. "Al-Ikhlas". Falls back to name_latin. */
  name_simple: string;
}

export interface SurahLoadResult {
  surahs: SeedSurah[];
  missing: boolean;
  detail: string;
}

export function loadSurahNames(): SurahLoadResult {
  const source = SOURCES.qulSurahNames;
  const file = path.join(RAW_DIR, source.file);

  if (!fs.existsSync(file)) {
    return {
      surahs: [],
      missing: true,
      detail: `${source.file} not present — surah names will not be imported.`,
    };
  }

  const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  const byNumber = new Map<number, SeedSurah>();

  const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

  const add = (key: unknown, value: Record<string, unknown>) => {
    const number = Number(key ?? value.id ?? value.number ?? value.surah ?? value.chapter);
    if (!Number.isInteger(number) || number < 1 || number > 114) return;

    const arabic = text(value.arabic_name ?? value.name_arabic ?? value.arabic ?? value.name_ar);
    const latin =
      text(value.name ?? value.name_latin ?? value.transliterated_name ?? value.name_en) ||
      text(value.simple_name ?? value.name_simple);
    const simple = text(value.simple_name ?? value.name_simple) || latin;

    // A surah with no name is not a surah name. Nothing is filled in for it.
    if (!arabic && !latin) return;
    byNumber.set(number, {
      number,
      name_arabic: arabic,
      name_latin: latin,
      name_simple: simple,
    });
  };

  if (Array.isArray(parsed)) {
    for (const row of parsed) {
      if (row && typeof row === 'object') add(undefined, row as Record<string, unknown>);
    }
  } else if (parsed && typeof parsed === 'object') {
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (value && typeof value === 'object') add(key, value as Record<string, unknown>);
    }
  }

  if (byNumber.size === 0) {
    throw new Error(
      `Could not read surah names from ${source.file}.\n` +
        `What the file actually looks like: ${describeShape(parsed)}\n` +
        'Add that shape to loadSurahNames() rather than guessing at the data.',
    );
  }

  const surahs = [...byNumber.values()].sort((a, b) => a.number - b.number);
  return {
    surahs,
    missing: false,
    detail: `${surahs.length} surah names from ${source.name} (Arabic and Latin; no Bangla).`,
  };
}
