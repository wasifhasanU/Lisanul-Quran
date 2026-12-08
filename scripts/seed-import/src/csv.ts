import fs from 'node:fs';
import { CSV_FILE, OUT_DIR } from './config.ts';
import type { Dataset, SeedWord } from './build.ts';

/**
 * Review sheet for the experts.
 *
 * Written as UTF-8 with a BOM so Excel opens Bangla and Arabic correctly
 * instead of showing mojibake — without the BOM Excel guesses the codepage and
 * guesses wrong.
 */

const BOM = '﻿';

const COLUMNS: Array<[string, (w: SeedWord) => string]> = [
  ['set', (w) => w.set],
  ['part', (w) => w.section],
  ['region', (w) => w.unit_name_en],
  ['region_bn', (w) => w.unit_name_bn],
  ['region_number', (w) => (w.region_number > 0 ? String(w.region_number) : '')],
  ['subject', (w) => w.subject],
  ['subject_source', (w) => w.subject_source],
  ['subject_confirmed', () => 'false'],
  ['subject_why', (w) => w.sources.subject ?? ''],
  ['status', (w) => w.status],
  ['#', (w) => String(w.sort_order)],
  ['unit', (w) => String(w.unit_number)],
  ['arabic', (w) => w.arabic],
  ['root', (w) => w.root ?? ''],
  ['word_type', (w) => w.word_type],
  ['meaning_bn', (w) => w.meaning_bn ?? ''],
  ['meaning_en', (w) => w.meaning_en ?? ''],
  ['translit_bn', (w) => w.translit_bn ?? ''],
  ['translit_en', (w) => w.translit_en ?? ''],
  ['meaning_from', (w) => (w.from_card_form ? "the card's own form" : 'its other forms')],
  ['quran_count', (w) => String(w.quran_count)],
  ['meaning_agreement_bn', (w) => percent(w.meaning_bn_agreement)],
  ['meaning_agreement_en', (w) => percent(w.meaning_en_agreement)],
  ['translit_agreement_en', (w) => percent(w.translit_en_agreement)],
  ['needs_expert_check', (w) => (w.low_agreement ? 'YES — occurrences disagreed' : '')],
  ['example_surah', (w) => (w.example ? String(w.example.surah) : '')],
  ['example_ayah', (w) => (w.example ? String(w.example.ayah) : '')],
  ['example_word_position', (w) => (w.example ? String(w.example.word_position) : '')],
  ['example_arabic', (w) => w.example?.arabic_text ?? ''],
  ['example_surface_form', (w) => w.example?.surface_form ?? ''],
  ['example_matches_card', (w) => w.example?.form_match ?? ''],
  ['example_translation_bn', (w) => w.example?.translation_bn ?? ''],
  ['example_translation_en', (w) => w.example?.translation_en ?? ''],
  // Where the recitation is read from. Not the example: see recitation.ts.
  ['audio_surah', (w) => (w.audio ? String(w.audio.surah) : '')],
  ['audio_ayah', (w) => (w.audio ? String(w.audio.ayah) : '')],
  ['audio_word_position', (w) => (w.audio ? String(w.audio.word_position) : '')],
  ['audio_form_heard', (w) => w.audio?.surface_form ?? ''],
  ['audio_matches_card', (w) => w.audio?.match ?? 'no verse writes this word'],
  ['audio_file', () => 'not stored — streamed at runtime, see Credits'],
  ['expert_reviewed', () => 'false'],
  ['expert_note', (w) => w.expert_note ?? ''],
  ['harakat_check', (w) => w.harakat_warning ?? ''],
  // Provenance, one column per field, so a reviewer can see where each value
  // came from without opening the database.
  ['source_arabic', (w) => w.sources.arabic ?? ''],
  ['source_root', (w) => w.sources.root ?? ''],
  ['source_word_type', (w) => w.sources.word_type ?? ''],
  ['source_quran_count', (w) => w.sources.quran_count ?? ''],
  ['source_meaning_bn', (w) => w.sources.meaning_bn ?? ''],
  ['source_meaning_en', (w) => w.sources.meaning_en ?? ''],
  ['source_translit_en', (w) => w.sources.translit_en ?? ''],
  ['source_example', (w) => w.sources.example ?? ''],
  ['source_audio_reference', (w) => w.sources.audio_reference ?? ''],
  ['import_key', (w) => w.import_key],
];

/** RFC 4180 quoting. A leading =, +, - or @ is prefixed so Excel cannot
 *  interpret a value as a formula. */
export function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(dataset: Dataset): string {
  const rows = [COLUMNS.map(([header]) => csvCell(header)).join(',')];
  for (const word of dataset.words) {
    rows.push(COLUMNS.map(([, pick]) => csvCell(pick(word))).join(','));
  }
  // CRLF so Excel on Windows is happy too.
  return BOM + rows.join('\r\n') + '\r\n';
}

export function writeCsv(dataset: Dataset): string {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(CSV_FILE, toCsv(dataset), 'utf8');
  return CSV_FILE;
}

/** Agreement as a readable percentage, blank when there is no meaning. */
function percent(value: number | null): string {
  return value === null ? '' : `${Math.round(value * 100)}%`;
}
