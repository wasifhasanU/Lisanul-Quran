import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR } from '../config.ts';
import { SOURCES, type SourceKey } from '../sources.ts';

/**
 * QUL word-by-word translation exports.
 *
 * These files need a signed-in QUL account to download, so the exact JSON shape
 * could not be verified while this was written. Rather than guess, the loader
 * accepts the shapes QUL is known to publish and, when it meets something else,
 * reports what it actually found so the mapping can be corrected in one pass.
 *
 * It never invents a meaning: a word with no entry in the file simply has no
 * meaning, and the field is left empty (CLAUDE.md rule 1).
 */

/** Keyed by `surah:ayah:word`, value is the translated text. */
export type WordTranslations = Map<string, string>;

export interface QulLoadResult {
  translations: WordTranslations;
  /** Null when the file is not present — a normal, non-fatal state. */
  missing: boolean;
  detail: string;
}

export function loadQulWordTranslations(key: SourceKey): QulLoadResult {
  const source = SOURCES[key];
  const file = path.join(RAW_DIR, source.file);

  if (!fs.existsSync(file)) {
    return {
      translations: new Map(),
      missing: true,
      detail: `${source.file} not present — meanings from this source will be left empty.`,
    };
  }

  const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  const translations: WordTranslations = new Map();

  const add = (location: string, text: unknown) => {
    if (typeof text !== 'string') return;
    const trimmed = text.trim();
    if (!trimmed) return;
    const match = /^(\d+)[:_](\d+)[:_](\d+)$/.exec(location.trim());
    if (!match) return;
    translations.set(`${Number(match[1])}:${Number(match[2])}:${Number(match[3])}`, trimmed);
  };

  // Shape A: { "1:1:1": "In the name", ... }
  // Shape B: { "1:1:1": { "text": "In the name" }, ... }
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    for (const [location, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string') add(location, value);
      else if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        add(location, record.text ?? record.translation ?? record.t);
      }
    }
  }

  // Shape C: [{ surah, ayah, word, text }, ...] or [{ location, text }, ...]
  if (Array.isArray(parsed)) {
    for (const row of parsed) {
      if (!row || typeof row !== 'object') continue;
      const record = row as Record<string, unknown>;
      const text = record.text ?? record.translation ?? record.t;
      if (typeof record.location === 'string') {
        add(record.location, text);
        continue;
      }
      const { surah, ayah, word } = record;
      if (
        typeof surah === 'number' &&
        typeof ayah === 'number' &&
        typeof word === 'number' &&
        typeof text === 'string'
      ) {
        add(`${surah}:${ayah}:${word}`, text);
      }
    }
  }

  if (translations.size === 0) {
    const shape = describeShape(parsed);
    throw new Error(
      `Could not read word translations from ${source.file}.\n` +
        `What the file actually looks like: ${shape}\n` +
        'Add that shape to loadQulWordTranslations() rather than guessing at the data.',
    );
  }

  return {
    translations,
    missing: false,
    detail: `${translations.size} word translations from ${source.name}.`,
  };
}

function describeShape(parsed: unknown): string {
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
