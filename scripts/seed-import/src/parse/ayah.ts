import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR } from '../config.ts';
import { SOURCES, type SourceKey } from '../sources.ts';

/**
 * Whole-ayah translations, for the example verse under a word card.
 *
 * These exports need a signed-in QUL account, so the exact JSON shape could not
 * be verified while this was written. Rather than guess at one, the loader
 * accepts the shapes QUL is known to publish and, when it meets something else,
 * says what it actually found so the mapping can be corrected in one pass —
 * the same approach the word-by-word loader takes.
 *
 * A missing ayah is simply missing: the card shows the Arabic with no
 * translation rather than anything invented (CLAUDE.md rule 1).
 */

/** Keyed by `surah:ayah`. */
export type AyahTranslations = Map<string, string>;

export interface AyahLoadResult {
  translations: AyahTranslations;
  missing: boolean;
  detail: string;
}

export function loadAyahTranslations(key: SourceKey): AyahLoadResult {
  const source = SOURCES[key];
  const file = path.join(RAW_DIR, source.file);

  if (!fs.existsSync(file)) {
    return {
      translations: new Map(),
      missing: true,
      detail: `${source.file} not present — example translations from this source will be empty.`,
    };
  }

  const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  const translations: AyahTranslations = new Map();

  const add = (surah: unknown, ayah: unknown, text: unknown) => {
    if (typeof text !== 'string') return;
    const trimmed = text.trim();
    if (!trimmed) return;
    const s = Number(surah);
    const a = Number(ayah);
    if (!Number.isInteger(s) || !Number.isInteger(a) || s < 1 || a < 1) return;
    translations.set(`${s}:${a}`, trimmed);
  };

  const addByKey = (location: string, text: unknown) => {
    const match = /^(\d+)[:_.](\d+)$/.exec(location.trim());
    if (match) add(match[1], match[2], text);
  };

  // Shape A: { "1:1": "In the name of Allah…", … }
  // Shape B: { "1:1": { "text": "…" }, … }
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    for (const [location, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string') addByKey(location, value);
      else if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        addByKey(location, record.text ?? record.translation ?? record.t);
      }
    }
  }

  // Shape C: [{ surah, ayah, text }, …], with chapter/verse and
  // verse_key spellings also accepted.
  if (Array.isArray(parsed)) {
    for (const row of parsed) {
      if (!row || typeof row !== 'object') continue;
      const record = row as Record<string, unknown>;
      const text = record.text ?? record.translation ?? record.t;
      const location = record.verse_key ?? record.location ?? record.key;
      if (typeof location === 'string') {
        addByKey(location, text);
        continue;
      }
      add(record.surah ?? record.chapter, record.ayah ?? record.verse ?? record.aya, text);
    }
  }

  if (translations.size === 0) {
    throw new Error(
      `Could not read ayah translations from ${source.file}.\n` +
        `What the file actually looks like: ${describeShape(parsed)}\n` +
        'Add that shape to loadAyahTranslations() rather than guessing at the data.',
    );
  }

  return {
    translations,
    missing: false,
    detail: `${translations.size} ayah translations from ${source.name}.`,
  };
}

export function describeShape(parsed: unknown): string {
  if (Array.isArray(parsed)) {
    const first = parsed[0];
    return `array of ${parsed.length}, first item keys: ${
      first && typeof first === 'object' ? Object.keys(first).join(', ') : typeof first
    }`;
  }
  if (parsed && typeof parsed === 'object') {
    const keys = Object.keys(parsed);
    const firstValue = keys[0] ? (parsed as Record<string, unknown>)[keys[0]] : undefined;
    return `object with ${keys.length} keys, first keys: ${keys.slice(0, 5).join(', ')}, first value type: ${
      firstValue && typeof firstValue === 'object'
        ? `object(${Object.keys(firstValue).join(', ')})`
        : typeof firstValue
    }`;
  }
  return typeof parsed;
}
