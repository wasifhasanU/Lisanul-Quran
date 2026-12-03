import type { WordStatus, WordType } from '@lisanul/shared';
import { supabase } from '../supabase.ts';

/**
 * Reading and writing words from the portal.
 *
 * Everything here goes through the anon key and the signed-in expert's own
 * session, so Row Level Security decides what they may see and change. The
 * queries ask for what the screens show and nothing more.
 */

export interface PortalWord {
  id: string;
  unit_id: string;
  sort_order: number;
  arabic: string;
  root: string | null;
  word_type: WordType;
  meaning_bn: string | null;
  meaning_en: string | null;
  translit_bn: string | null;
  translit_en: string | null;
  quran_count: number | null;
  subject: string | null;
  subject_source: string | null;
  subject_confirmed: boolean;
  audio_surah: number | null;
  audio_ayah: number | null;
  audio_word_position: number | null;
  audio_form: string | null;
  audio_match: string | null;
  expert_note: string | null;
  expert_reviewed: boolean;
  status: WordStatus;
  sources: Record<string, string>;
  units: {
    number: number;
    title_en: string;
    title_bn: string;
    levels: { number: number; name_en: string; name_bn: string } | null;
  } | null;
  word_examples: Array<{
    id: string;
    surah: number;
    ayah: number;
    word_position: number | null;
    arabic_text: string;
    translation_bn: string | null;
    translation_en: string | null;
  }>;
}

const SELECT =
  'id, unit_id, sort_order, arabic, root, word_type, meaning_bn, meaning_en, translit_bn, ' +
  'translit_en, quran_count, subject, subject_source, subject_confirmed, audio_surah, ' +
  'audio_ayah, audio_word_position, audio_form, audio_match, expert_note, expert_reviewed, ' +
  'status, sources, units(number, title_en, title_bn, levels(number, name_en, name_bn)), ' +
  'word_examples(id, surah, ayah, word_position, arabic_text, translation_bn, translation_en)';

/** Everything an expert can see, in course order. Read once, filtered in the page. */
export async function loadWords(): Promise<PortalWord[]> {
  const rows: PortalWord[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await supabase
      .from('words')
      .select(SELECT)
      .order('sort_order', { ascending: true })
      .range(from, from + 499);
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as unknown as PortalWord[]));
    if ((data?.length ?? 0) < 500) return rows;
  }
}

export interface HistoryEntry {
  id: string;
  changed_at: string;
  changed_by: string | null;
  author: string | null;
  changes: Array<{ field: string; before: unknown; after: unknown }>;
}

/** What has changed on a word, newest first, with who changed it. */
export async function loadHistory(wordId: string): Promise<HistoryEntry[]> {
  const { data, error } = await supabase
    .from('word_history')
    .select('id, changed_at, changed_by, old_row, new_row, profiles:changed_by(display_name)')
    .eq('word_id', wordId)
    .order('changed_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => {
    const before = (row.old_row ?? {}) as Record<string, unknown>;
    const after = (row.new_row ?? {}) as Record<string, unknown>;
    const fields = new Set([...Object.keys(before), ...Object.keys(after)]);
    const changes = [...fields]
      .filter((field) => field !== 'updated_at')
      .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
      .map((field) => ({ field, before: before[field], after: after[field] }));

    // PostgREST returns an embedded row as an array when it cannot prove the
    // relationship is to-one, so take either shape.
    const embedded = row.profiles as
      { display_name: string | null } | Array<{ display_name: string | null }> | null;
    const profile = Array.isArray(embedded) ? embedded[0] : embedded;
    return {
      id: row.id as string,
      changed_at: row.changed_at as string,
      changed_by: row.changed_by as string | null,
      author: profile?.display_name ?? null,
      changes,
    };
  });
}

/** Saves an expert's changes. The trigger records who and what. */
export async function saveWord(id: string, fields: Partial<PortalWord>): Promise<void> {
  const { error } = await supabase.from('words').update(fields).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function saveExample(
  exampleId: string,
  fields: { surah: number; ayah: number; word_position: number | null },
): Promise<void> {
  const { error } = await supabase.from('word_examples').update(fields).eq('id', exampleId);
  if (error) throw new Error(error.message);
}

/** A comment on a word, which is how a reviewer sends one back. */
export async function addComment(wordId: string, body: string): Promise<void> {
  const { error } = await supabase.from('review_comments').insert({ word_id: wordId, body });
  if (error) throw new Error(error.message);
}

export interface Surah {
  number: number;
  name_arabic: string;
  name_latin: string;
  name_simple: string;
  name_bn: string | null;
}

export async function loadSurahs(): Promise<Surah[]> {
  const { data, error } = await supabase
    .from('surahs')
    .select('number, name_arabic, name_latin, name_simple, name_bn')
    .order('number', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Surah[];
}

export async function saveSurahName(number: number, nameBn: string | null): Promise<void> {
  const { error } = await supabase.from('surahs').update({ name_bn: nameBn }).eq('number', number);
  if (error) throw new Error(error.message);
}

export interface PortalUser {
  id: string;
  display_name: string | null;
  role: string;
  created_at: string;
}

export async function loadUsers(): Promise<PortalUser[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, role, created_at')
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as PortalUser[];
}

export async function setUserRole(id: string, role: string): Promise<void> {
  const { error } = await supabase.from('profiles').update({ role }).eq('id', id);
  if (error) throw new Error(error.message);
}

/** Where a word's recitation can be heard, through our own edge function. */
export async function audioUrlFor(
  surah: number,
  ayah: number,
  word: number,
): Promise<string | null> {
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!base) return null;
  const response = await fetch(
    `${base}/functions/v1/word-audio?surah=${surah}&ayah=${ayah}&word=${word}`,
    { headers: key ? { apikey: key } : undefined },
  );
  if (!response.ok) return null;
  const body = (await response.json()) as { url?: string | null };
  return typeof body.url === 'string' && body.url.length > 0 ? body.url : null;
}
