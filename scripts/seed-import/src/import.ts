import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { IMPORT_VERSION, readDbConfig, UNIT_SIZE } from './config.ts';
import { stamp } from './sources.ts';
import type { Dataset, SeedWord, WordSet } from './build.ts';

/**
 * Writes the dataset to Supabase.
 *
 * Uses the secret key, which bypasses Row Level Security. That is what lets the
 * import create rows directly as `published` without weakening the portal's
 * rules: the draft -> published guard is a trigger on UPDATE plus an RLS policy
 * on INSERT, and neither applies to a service-role insert. Every normal edit
 * made by a person in the portal still goes through the full workflow.
 *
 * Re-runnable: words are matched on `sources->>'import_key'`, which carries a
 * unique index, so a second run updates rather than duplicates.
 */

export interface ImportResult {
  levelIds: Map<WordSet, string>;
  /** How many of the 114 surah names were written. */
  surahsWritten: number;
  unitsCreated: number;
  inserted: number;
  updated: number;
  examplesWritten: number;
  /**
   * Rows this import created on an earlier run but no longer produces — for
   * instance a word that has since been dropped from Level 1. They are
   * unpublished rather than deleted: an expert may have edited them, and a
   * published word nothing manages is worse than a draft one.
   */
  retired: string[];
}

function client(): SupabaseClient {
  const { url, secretKey } = readDbConfig();
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * The levels this import creates.
 *
 * Level 1 holds words a learner can actually be taught. The other two arrive
 * unpublished, for the portal queue rather than for lessons: building blocks
 * are the attached prefixes and suffixes, real vocabulary that nothing
 * describes in isolation yet, and variant forms are spellings of a word Level 1
 * already teaches, waiting on a merge decision. Their numbers are
 * non-positive so they sort behind the teaching levels and leave 1, 2, 3 free.
 */
const LEVELS = {
  'level-1': {
    number: 1,
    name_bn: 'স্তর ১',
    name_en: 'Level 1',
    kind: 'core' as const,
    sort_order: 1,
  },
  'building-blocks': {
    number: 0,
    name_bn: 'শব্দের অংশ',
    name_en: 'Building blocks',
    kind: 'foundation' as const,
    sort_order: 0,
  },
  'variant-forms': {
    number: -1,
    name_bn: 'একই শব্দের ভিন্ন রূপ',
    name_en: 'Variant forms',
    kind: 'group' as const,
    sort_order: -1,
  },
};

async function upsertLevels(db: SupabaseClient): Promise<Map<WordSet, string>> {
  const ids = new Map<WordSet, string>();

  for (const [set, level] of Object.entries(LEVELS) as Array<
    [WordSet, (typeof LEVELS)['level-1']]
  >) {
    const { data, error } = await db
      .from('levels')
      .upsert(level, { onConflict: 'number' })
      .select('id')
      .single();
    if (error || !data) throw new Error(`levels (${set}): ${error?.message}`);
    ids.set(set, data.id as string);
  }

  return ids;
}

/**
 * Writes the surah names.
 *
 * `name_bn` is never sent. The import has no Bangla name to write — no source
 * has one — and sending null would wipe whatever an expert had typed in the
 * portal on an earlier day. Leaving the column out of the row means a re-run
 * updates the Latin and Arabic names and leaves the expert's work alone.
 */
async function upsertSurahs(db: SupabaseClient, dataset: Dataset): Promise<number> {
  if (dataset.surahs.length === 0) return 0;

  const rows = dataset.surahs.map((surah) => ({
    number: surah.number,
    name_arabic: surah.name_arabic,
    name_latin: surah.name_latin,
    name_simple: surah.name_simple,
    sources: {
      name_arabic: `${stamp('qulSurahNames')} — surah ${surah.number}`,
      name_latin: `${stamp('qulSurahNames')} — surah ${surah.number}`,
      name_bn: 'No source names the surahs in Bangla. An expert writes this in the portal.',
    },
  }));

  const { error } = await db.from('surahs').upsert(rows, { onConflict: 'number' });
  if (error) throw new Error(`surahs: ${error.message}`);
  return rows.length;
}

async function upsertUnits(
  db: SupabaseClient,
  levelId: string,
  unitNumbers: number[],
): Promise<Map<number, string>> {
  if (unitNumbers.length === 0) return new Map();

  const rows = unitNumbers.map((number) => ({
    level_id: levelId,
    number,
    title_bn: `ইউনিট ${number}`,
    title_en: `Unit ${number}`,
    sort_order: number,
  }));

  const { data, error } = await db
    .from('units')
    .upsert(rows, { onConflict: 'level_id,number' })
    .select('id, number');

  if (error || !data) throw new Error(`units: ${error?.message}`);
  return new Map(data.map((u) => [u.number as number, u.id as string]));
}

function wordRow(word: SeedWord, unitId: string) {
  return {
    unit_id: unitId,
    sort_order: word.sort_order,
    arabic: word.arabic,
    root: word.root,
    word_type: word.word_type,
    meaning_bn: word.meaning_bn,
    meaning_en: word.meaning_en,
    translit_bn: word.translit_bn,
    translit_en: word.translit_en,
    quran_count: word.quran_count,
    // Where the word itself is recited, chosen by how it is written rather
    // than taken from the example ayah — see scripts/seed-import/src/recitation.ts.
    audio_surah: word.audio?.surah ?? null,
    audio_ayah: word.audio?.ayah ?? null,
    audio_word_position: word.audio?.word_position ?? null,
    audio_form: word.audio?.surface_form ?? null,
    audio_match: word.audio?.match ?? null,
    expert_note: word.expert_note,
    // Level 1 goes live so lessons have content; building blocks stay draft
    // until an expert writes their meanings. Neither is marked as checked.
    status: word.status,
    expert_reviewed: false,
    sources: word.sources,
  };
}

export async function importDataset(dataset: Dataset): Promise<ImportResult> {
  const db = client();

  const levelIds = await upsertLevels(db);
  const surahsWritten = await upsertSurahs(db, dataset);

  // Units are numbered within their own level, so each set gets its own map.
  const units = new Map<string, string>();
  let unitCount = 0;

  for (const [set, levelId] of levelIds) {
    const numbers = [
      ...new Set(dataset.words.filter((w) => w.set === set).map((w) => w.unit_number)),
    ].sort((a, b) => a - b);
    const created = await upsertUnits(db, levelId, numbers);
    for (const [number, id] of created) units.set(`${set}:${number}`, id);
    unitCount += created.size;
  }

  // Which import keys are already in the database?
  const keys = dataset.words.map((w) => w.import_key);
  const existing = new Map<string, string>();
  for (let i = 0; i < keys.length; i += 50) {
    const batch = keys.slice(i, i + 50);
    const { data, error } = await db
      .from('words')
      .select('id, sources')
      .in('sources->>import_key', batch);
    if (error) throw new Error(`looking up existing words: ${error.message}`);
    for (const row of data ?? []) {
      const key = (row.sources as Record<string, string> | null)?.import_key;
      if (key) existing.set(key, row.id as string);
    }
  }

  let inserted = 0;
  let updated = 0;
  const wordIds = new Map<string, string>();

  for (const word of dataset.words) {
    const unitId = units.get(`${word.set}:${word.unit_number}`);
    if (!unitId) throw new Error(`no unit for word ${word.import_key}`);
    const row = wordRow(word, unitId);
    const existingId = existing.get(word.import_key);

    if (existingId) {
      const { error } = await db.from('words').update(row).eq('id', existingId);
      if (error) throw new Error(`updating ${word.import_key}: ${error.message}`);
      wordIds.set(word.import_key, existingId);
      updated += 1;
    } else {
      const { data, error } = await db.from('words').insert(row).select('id').single();
      if (error || !data) throw new Error(`inserting ${word.import_key}: ${error?.message}`);
      wordIds.set(word.import_key, data.id as string);
      inserted += 1;
    }
  }

  // Examples are replaced wholesale, so a re-run cannot pile them up.
  let examplesWritten = 0;
  for (const word of dataset.words) {
    const wordId = wordIds.get(word.import_key)!;
    const { error: deleteError } = await db.from('word_examples').delete().eq('word_id', wordId);
    if (deleteError) throw new Error(`clearing examples: ${deleteError.message}`);

    if (!word.example) continue;
    const { error } = await db.from('word_examples').insert({
      word_id: wordId,
      surah: word.example.surah,
      ayah: word.example.ayah,
      word_position: word.example.word_position,
      arabic_text: word.example.arabic_text,
      translation_bn: word.example.translation_bn,
      translation_en: word.example.translation_en,
      translation_source: word.example.translation_source,
    });
    if (error) throw new Error(`example for ${word.import_key}: ${error.message}`);
    examplesWritten += 1;
  }

  const retired = await retireStaleWords(db, new Set(keys));

  return {
    levelIds,
    surahsWritten,
    unitsCreated: unitCount,
    inserted,
    updated,
    examplesWritten,
    retired,
  };
}

export { UNIT_SIZE };

/**
 * Unpublishes words from an earlier run of this import that the current
 * dataset no longer contains. Only rows carrying this import's version prefix
 * are touched — anything an expert created by hand is left alone.
 */
async function retireStaleWords(db: SupabaseClient, current: Set<string>): Promise<string[]> {
  const { data, error } = await db
    .from('words')
    .select('id, arabic, status, sources')
    .like('sources->>import_key', `${IMPORT_VERSION}:%`);

  if (error) throw new Error(`looking for stale words: ${error.message}`);

  const stale = (data ?? []).filter((row) => {
    const key = (row.sources as Record<string, string> | null)?.import_key;
    return key !== undefined && !current.has(key) && row.status === 'published';
  });

  for (const row of stale) {
    const { error: updateError } = await db
      .from('words')
      .update({ status: 'draft', published_at: null })
      .eq('id', row.id);
    if (updateError) throw new Error(`retiring ${row.id}: ${updateError.message}`);
  }

  return stale.map((row) => row.arabic as string);
}
