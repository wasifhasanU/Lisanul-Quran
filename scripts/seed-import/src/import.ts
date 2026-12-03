import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { COURSE_LEVELS } from '@lisanul/shared/course';
import {
  editedByHand,
  protectedFields,
  withoutProtected,
  type HistoryRow,
  type WordState,
} from './expert-edits.ts';
import { IMPORT_VERSION, readDbConfig, UNIT_SIZE } from './config.ts';
import { stamp } from './sources.ts';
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
  /** The database id of every level this import wrote, by section key. */
  levelIds: Map<string, string>;
  /** How many of the 114 surah names were written. */
  surahsWritten: number;
  unitsCreated: number;
  /** Units left behind by an earlier structure, now holding nothing. */
  unitsRemoved: number;
  inserted: number;
  updated: number;
  /** Words every field of which now belongs to an expert. */
  leftAlone: number;
  /** Words where at least one field was left as an expert left it. */
  protectedWords: number;
  protectedFields: number;
  examplesWritten: number;
  /**
   * Rows this import created on an earlier run but no longer produces — for
   * instance a word that has since been dropped from Level 1. They are
   * unpublished rather than deleted: an expert may have edited them, and a
   * published word nothing manages is worse than a draft one.
   */
  retired: string[];
}

/**
 * How many times a single request is tried before the import gives up.
 *
 * An import of several hundred words is several hundred requests, and over
 * that many a connection will occasionally drop — one `fetch failed` halfway
 * through should not cost the whole run. Only the request is repeated; every
 * write here is an upsert or a delete-then-insert for one word, so repeating
 * one writes the same row again rather than a second row.
 */
const ATTEMPTS = 5;
const BACKOFF_MS = 1_000;

/**
 * A connection that dropped, rather than a database that said no.
 *
 * supabase-js does not throw when the request never reaches the server, or
 * when something between here and the database answers instead of it: it hands
 * back the same `{ error }` shape PostgREST uses. Across hundreds of requests
 * this import has seen both — a dropped connection, and Cloudflare's own error
 * page in place of a reply.
 *
 * The thing that tells the two apart is the code. PostgREST gives every
 * refusal one: a constraint violation, an unknown column, a policy that said
 * no. Those would answer the same however often they were asked. An error with
 * no code did not come from the database, so it is worth asking again.
 */
function looksTransient(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code } = error as { code?: string };
  return !code;
}

async function withRetry<T>(what: string, work: () => PromiseLike<T>): Promise<T> {
  let last = 'no attempt was made';

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let result: T | undefined;
    try {
      // Supabase's builders are thenables rather than promises, so each call
      // is awaited here instead of being passed around unresolved.
      result = await work();
      const error = (result as { error?: unknown }).error;
      if (!looksTransient(error)) return result;
      last = (error as { message?: string }).message ?? 'the connection failed';
    } catch (thrown) {
      last = thrown instanceof Error ? thrown.message : String(thrown);
    }

    if (attempt === ATTEMPTS) break;
    await new Promise((resolve) => setTimeout(resolve, BACKOFF_MS * attempt));
    console.log(`  ${what} failed (${last}) — attempt ${attempt + 1} of ${ATTEMPTS}`);
  }

  throw new Error(`${what}: ${last}`);
}

/** Splits a list into batches, so one request carries many rows. */
function inBatches<T>(items: readonly T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < items.length; i += size) batches.push(items.slice(i, i + size));
  return batches;
}

/**
 * How many rows go in one request. Small enough that a batch is a quick
 * request — a hundred ayahs of Arabic in one insert is a large body, and a
 * slow request is the one that gets cut off.
 */
const BATCH_SIZE = 50;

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
/**
 * The levels the database holds.
 *
 * The taught ones come from the shared course plan — Level 1, Level 2, then
 * the groups — so the portal's structure is the course's structure. The two
 * unpublished sets sit outside the course with non-positive numbers, behind
 * everything a learner will ever see.
 */
interface LevelRow {
  key: string;
  number: number;
  name_bn: string;
  name_en: string;
  kind: 'foundation' | 'core' | 'group';
  sort_order: number;
}

const OUTSIDE_THE_COURSE: LevelRow[] = [
  {
    key: 'building-blocks',
    number: 0,
    name_bn: 'শব্দের অংশ',
    name_en: 'Building blocks',
    kind: 'foundation',
    sort_order: 0,
  },
  {
    key: 'variant-forms',
    number: -1,
    name_bn: 'একই শব্দের ভিন্ন রূপ',
    name_en: 'Variant forms',
    kind: 'group',
    sort_order: -1,
  },
];

/** Every level this import writes, in the order they are taught. */
function levelRows(dataset: Dataset): LevelRow[] {
  const used = new Set(dataset.words.map((word) => word.section));
  const taught: LevelRow[] = COURSE_LEVELS.filter((level) => used.has(level.key)).map((level) => ({
    key: level.key,
    number: level.number,
    name_bn: level.name_bn,
    name_en: level.name_en,
    kind: 'core' as const,
    sort_order: level.number,
  }));

  return [...taught, ...OUTSIDE_THE_COURSE.filter((level) => used.has(level.key))];
}

async function upsertLevels(db: SupabaseClient, dataset: Dataset): Promise<Map<string, string>> {
  const ids = new Map<string, string>();

  for (const { key, ...level } of levelRows(dataset)) {
    const { data, error } = await withRetry(`level ${key}`, () =>
      db.from('levels').upsert(level, { onConflict: 'number' }).select('id').single(),
    );
    if (error || !data) throw new Error(`levels (${key}): ${error?.message}`);
    ids.set(key, data.id as string);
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

  const { error } = await withRetry('surah names', () =>
    db.from('surahs').upsert(rows, { onConflict: 'number' }),
  );
  if (error) throw new Error(`surahs: ${error.message}`);
  return rows.length;
}

interface UnitRow {
  number: number;
  title_en: string;
  title_bn: string;
}

async function upsertUnits(
  db: SupabaseClient,
  levelId: string,
  units: UnitRow[],
): Promise<Map<number, string>> {
  if (units.length === 0) return new Map();

  const rows = units.map((unit) => ({
    level_id: levelId,
    number: unit.number,
    title_bn: unit.title_bn,
    title_en: unit.title_en,
    sort_order: unit.number,
  }));

  const { data, error } = await withRetry('units', () =>
    db.from('units').upsert(rows, { onConflict: 'level_id,number' }).select('id, number'),
  );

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
    // What the word is about. Never confirmed by the import: an expert
    // settles it in the portal, and until then the app knows it is a guess.
    subject: word.subject || null,
    subject_source: word.subject ? word.subject_source : null,
    subject_confirmed: false,
    // Where the word itself is recited, chosen by how it is written rather
    // than taken from the example ayah — see scripts/seed-import/src/recitation.ts.
    audio_surah: word.audio?.surah ?? null,
    audio_ayah: word.audio?.ayah ?? null,
    audio_word_position: word.audio?.word_position ?? null,
    audio_form: word.audio?.surface_form ?? null,
    audio_match: word.audio?.match ?? null,
    expert_note: word.expert_note,
    // The taught words go live so lessons have content; building blocks stay
    // draft until an expert writes their meanings.
    //
    // `expert_reviewed` and `subject_confirmed` are deliberately absent: they
    // are an expert's to set, and a re-import that wrote them would undo a
    // review. They are set once, on insert, below.
    status: word.status,
    sources: word.sources,
  };
}

export async function importDataset(dataset: Dataset): Promise<ImportResult> {
  const db = client();

  const levelIds = await upsertLevels(db, dataset);
  const surahsWritten = await upsertSurahs(db, dataset);

  // Units are numbered within their own level, so each set gets its own map.
  const units = new Map<string, string>();
  let unitCount = 0;

  for (const [section, levelId] of levelIds) {
    const mine = dataset.words.filter((w) => w.section === section);
    const byNumber = new Map<number, UnitRow>();
    for (const word of mine) {
      if (byNumber.has(word.unit_number)) continue;
      byNumber.set(word.unit_number, {
        number: word.unit_number,
        // A group carries its subject's name; a plain unit is numbered.
        title_en: word.unit_name_en || `Unit ${word.unit_number}`,
        title_bn: word.unit_name_bn || `ইউনিট ${word.unit_number}`,
      });
    }
    const created = await upsertUnits(
      db,
      levelId,
      [...byNumber.values()].sort((a, b) => a.number - b.number),
    );
    for (const [number, id] of created) units.set(`${section}:${number}`, id);
    unitCount += created.size;
  }

  // Which import keys are already in the database, and what state are they in?
  const keys = dataset.words.map((w) => w.import_key);
  const existing = new Map<string, string>();
  const state = new Map<string, WordState>();
  for (let i = 0; i < keys.length; i += 50) {
    const batch = keys.slice(i, i + 50);
    const { data, error } = await withRetry('looking up existing words', () =>
      db
        .from('words')
        .select('id, sources, expert_reviewed, subject_confirmed')
        .in('sources->>import_key', batch),
    );
    if (error) throw new Error(`looking up existing words: ${error.message}`);
    for (const row of data ?? []) {
      const key = (row.sources as Record<string, string> | null)?.import_key;
      if (!key) continue;
      existing.set(key, row.id as string);
      state.set(row.id as string, {
        expert_reviewed: row.expert_reviewed as boolean | null,
        subject_confirmed: row.subject_confirmed as boolean | null,
      });
    }
  }

  // What has been changed by hand since the last import. Nothing a person
  // edited is written over — see expert-edits.ts for the whole rule.
  const edited = await loadExpertEdits(db, [...existing.values()]);

  let inserted = 0;
  let updated = 0;
  let leftAlone = 0;
  let protectedWords = 0;
  let protectedFieldCount = 0;
  const wordIds = new Map<string, string>();

  let done = 0;
  for (const word of dataset.words) {
    if (done > 0 && done % 100 === 0) console.log(`  ${done} of ${dataset.words.length} words…`);
    done += 1;
    const unitId = units.get(`${word.section}:${word.unit_number}`);
    if (!unitId) throw new Error(`no unit for word ${word.import_key}`);
    const row = wordRow(word, unitId);
    const existingId = existing.get(word.import_key);

    if (existingId) {
      const keep = protectedFields(
        state.get(existingId) ?? {},
        edited.get(existingId) ?? new Set(),
      );
      const mine = withoutProtected(row, keep);
      if (keep.size > 0) {
        protectedWords += 1;
        protectedFieldCount += keep.size;
      }

      if (Object.keys(mine).length === 0) {
        // Everything about this word is an expert's now.
        wordIds.set(word.import_key, existingId);
        leftAlone += 1;
      } else {
        const { error } = await withRetry(`updating ${word.import_key}`, () =>
          db.from('words').update(mine).eq('id', existingId),
        );
        if (error) throw new Error(`updating ${word.import_key}: ${error.message}`);
        wordIds.set(word.import_key, existingId);
        updated += 1;
      }
    } else {
      const { data, error } = await withRetry(`inserting ${word.import_key}`, () =>
        db
          .from('words')
          .insert({ ...row, expert_reviewed: false, subject_confirmed: false })
          .select('id')
          .single(),
      );
      if (error || !data) throw new Error(`inserting ${word.import_key}: ${error?.message}`);
      wordIds.set(word.import_key, data.id as string);
      inserted += 1;
    }
  }

  // Examples are replaced wholesale, so a re-run cannot pile them up. They go
  // a hundred at a time: a word-by-word import of five hundred words is well
  // over a thousand requests, and over that many a connection will drop.
  const exampleRows = dataset.words
    .filter((word) => word.example)
    .map((word) => ({
      word_id: wordIds.get(word.import_key)!,
      surah: word.example!.surah,
      ayah: word.example!.ayah,
      word_position: word.example!.word_position,
      arabic_text: word.example!.arabic_text,
      translation_bn: word.example!.translation_bn,
      translation_en: word.example!.translation_en,
      translation_source: word.example!.translation_source,
    }));

  console.log(`  writing ${exampleRows.length} examples…`);
  for (const batch of inBatches([...wordIds.values()], BATCH_SIZE)) {
    const { error } = await withRetry('clearing examples', () =>
      db.from('word_examples').delete().in('word_id', batch),
    );
    if (error) throw new Error(`clearing examples: ${error.message}`);
  }

  for (const batch of inBatches(exampleRows, BATCH_SIZE)) {
    const { error } = await withRetry('writing examples', () =>
      db.from('word_examples').insert(batch),
    );
    if (error) throw new Error(`writing examples: ${error.message}`);
  }

  const examplesWritten = exampleRows.length;

  const retired = await retireStaleWords(db, new Set(keys));
  const unitsRemoved = await removeEmptyUnits(db, [...levelIds.values()], new Set(units.values()));

  return {
    levelIds,
    surahsWritten,
    unitsCreated: unitCount,
    unitsRemoved,
    inserted,
    updated,
    leftAlone,
    protectedWords,
    protectedFields: protectedFieldCount,
    examplesWritten,
    retired,
  };
}

export { UNIT_SIZE };

/**
 * Every change a person has made to these words, read from the audit trail.
 *
 * The trail records `auth.uid()`, which is null for the import's own writes,
 * so a row with an author is a person's edit. Read in batches because the
 * trail grows with every save.
 */
async function loadExpertEdits(
  db: SupabaseClient,
  wordIds: readonly string[],
): Promise<Map<string, Set<string>>> {
  const history: HistoryRow[] = [];

  for (const batch of inBatches(wordIds, BATCH_SIZE)) {
    const { data, error } = await withRetry('reading the audit trail', () =>
      db
        .from('word_history')
        .select('word_id, changed_by, old_row, new_row')
        .in('word_id', batch)
        .not('changed_by', 'is', null),
    );
    if (error) throw new Error(`reading the audit trail: ${error.message}`);
    history.push(...((data ?? []) as HistoryRow[]));
  }

  return editedByHand(history);
}

/**
 * Clears away units that an earlier shape of the course left behind.
 *
 * Level 1 once held all five hundred words in fifty units; it now holds a
 * hundred in ten, and the other forty would sit in the portal as empty
 * shelves. Only a unit with no word in it at all is removed, so a unit an
 * expert has filled by hand survives whatever the import does.
 */
async function removeEmptyUnits(
  db: SupabaseClient,
  levelIds: readonly string[],
  keep: ReadonlySet<string>,
): Promise<number> {
  const { data, error } = await withRetry('listing units', () =>
    db.from('units').select('id').in('level_id', levelIds),
  );
  if (error) throw new Error(`listing units: ${error.message}`);

  const candidates = (data ?? []).map((unit) => unit.id as string).filter((id) => !keep.has(id));
  if (candidates.length === 0) return 0;

  const { data: occupied, error: wordsError } = await withRetry('checking units', () =>
    db.from('words').select('unit_id').in('unit_id', candidates),
  );
  if (wordsError) throw new Error(`checking units: ${wordsError.message}`);

  const inUse = new Set((occupied ?? []).map((row) => row.unit_id as string));
  const empty = candidates.filter((id) => !inUse.has(id));
  if (empty.length === 0) return 0;

  for (const batch of inBatches(empty, BATCH_SIZE)) {
    const { error: deleteError } = await withRetry('removing empty units', () =>
      db.from('units').delete().in('id', batch),
    );
    if (deleteError) throw new Error(`removing empty units: ${deleteError.message}`);
  }
  return empty.length;
}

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
