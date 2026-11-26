import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readDbConfig, UNIT_SIZE } from './config.ts';
import type { Dataset, SeedWord } from './build.ts';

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
  levelId: string;
  unitsCreated: number;
  inserted: number;
  updated: number;
  examplesWritten: number;
}

function client(): SupabaseClient {
  const { url, secretKey } = readDbConfig();
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function upsertLevel(db: SupabaseClient): Promise<string> {
  const { data, error } = await db
    .from('levels')
    .upsert(
      {
        number: 1,
        name_bn: 'স্তর ১',
        name_en: 'Level 1',
        kind: 'core',
        sort_order: 1,
      },
      { onConflict: 'number' },
    )
    .select('id')
    .single();

  if (error || !data) throw new Error(`levels: ${error?.message}`);
  return data.id as string;
}

async function upsertUnits(
  db: SupabaseClient,
  levelId: string,
  unitNumbers: number[],
): Promise<Map<number, string>> {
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
    expert_note: word.expert_note,
    // Imported straight to published so there is content to test lessons with,
    // but never marked as checked by a human.
    status: 'published' as const,
    expert_reviewed: false,
    sources: word.sources,
  };
}

export async function importDataset(dataset: Dataset): Promise<ImportResult> {
  const db = client();

  const levelId = await upsertLevel(db);
  const unitNumbers = [...new Set(dataset.words.map((w) => w.unit_number))].sort((a, b) => a - b);
  const units = await upsertUnits(db, levelId, unitNumbers);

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
    const unitId = units.get(word.unit_number);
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

  return {
    levelId,
    unitsCreated: units.size,
    inserted,
    updated,
    examplesWritten,
  };
}

export { UNIT_SIZE };
