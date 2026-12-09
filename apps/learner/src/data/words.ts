import { LEARNER_VISIBLE_STATUS, type JourneyRegion, type Surah } from '@lisanul/shared';
import { supabase } from '../supabase.ts';
import {
  cacheRegions,
  cacheSurahs,
  cacheWords,
  getCachedRegions,
  getCachedSurahs,
  getCachedWords,
  getLastSyncedAt,
} from '../store/db.ts';
import type { LearnerWord } from './types.ts';

/**
 * Loading published words.
 *
 * Two rules meet here:
 *   - only published words are ever read (CLAUDE.md rule 2). The database
 *     enforces this through RLS; the explicit filter below is a second layer,
 *     never the only one.
 *   - the app must work offline (rule 5), so every successful fetch is cached
 *     and the cache is what the app reads when the network is gone.
 */

/**
 * The word, its examples, and where on the journey it is taught.
 *
 * `region` and `sort_order` come down with the word, so the path is drawn from
 * what the sources and the experts arranged rather than from the order rows
 * happen to arrive in. The places themselves are a separate, tiny query
 * (`loadRegions`), and the published filter still applies to the words.
 */
const SELECT =
  'id, unit_id, sort_order, arabic, root, word_type, meaning_bn, meaning_en, ' +
  'translit_bn, translit_en, audio_normal_path, audio_slow_path, ' +
  'audio_surah, audio_ayah, audio_word_position, audio_form, audio_match, quran_count, ' +
  'subject, subject_source, subject_confirmed, region, ' +
  'expert_note, status, expert_reviewed, created_by, reviewed_by, published_at, ' +
  'created_at, updated_at, sources, word_examples(*)';

/**
 * How long to wait for the network before falling back to what is on the
 * device. An offline-first app must never sit on a loading screen because a
 * request is hanging — a captive portal or a dead connection should look the
 * same as being offline, and quickly.
 */
export const NETWORK_TIMEOUT_MS = 5_000;

class TimeoutError extends Error {
  constructor() {
    super(`No response within ${NETWORK_TIMEOUT_MS}ms`);
    this.name = 'TimeoutError';
  }
}

function withTimeout<T>(work: PromiseLike<T>, ms = NETWORK_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError()), ms);
    Promise.resolve(work).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

export interface LoadResult {
  words: LearnerWord[];
  source: 'network' | 'cache';
  lastSyncedAt: string | null;
  /** Set when the network failed and the cache was used instead. */
  offlineReason?: string;
}

export async function loadPublishedWords(): Promise<LoadResult> {
  try {
    const { data, error, count } = await withTimeout(
      supabase
        .from('words')
        .select(SELECT, { count: 'exact' })
        .eq('status', LEARNER_VISIBLE_STATUS)
        .order('sort_order', { ascending: true }),
    );

    if (error) throw new Error(error.message);

    const rows = data ?? [];
    const words = rows.map(toLearnerWord).filter(isPublished);

    // Whether this is the whole published course or only as much of it as one
    // request would carry. The server counts what it matched, so a truncated
    // reply is told apart from a course that has genuinely shrunk — and only
    // the second may remove a word from the device. Where it declines to
    // count, nothing is removed.
    const whole = count !== null && count === rows.length;
    if (words.length > 0) await cacheWords(words, { whole });

    return { words, source: 'network', lastSyncedAt: await getLastSyncedAt() };
  } catch (error) {
    const cached = await getCachedWords();
    return {
      words: cached.filter(isPublished),
      source: 'cache',
      lastSyncedAt: await getLastSyncedAt(),
      offlineReason: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * The surah names, cached like the words.
 *
 * They are reference data, not lesson content, so there is no published filter
 * here — but they are cached for the same reason the words are: a card that
 * cites "Al-Ikhlas 112:2" must still say so on a plane (CLAUDE.md rule 5).
 * If nothing can be loaded, the card falls back to the number alone.
 */
export async function loadSurahs(): Promise<Surah[]> {
  try {
    const { data, error } = await withTimeout(
      supabase.from('surahs').select('*').order('number', { ascending: true }),
    );
    if (error) throw new Error(error.message);

    const surahs = (data ?? []) as Surah[];
    if (surahs.length > 0) await cacheSurahs(surahs);
    return surahs;
  } catch {
    return getCachedSurahs();
  }
}

/**
 * The journey's regions, cached like the surah names.
 *
 * Course structure rather than lesson content, so there is no published filter
 * here: a region holds a place and its colours, never a word's meaning. If
 * nothing can be loaded at all, the path falls back to the region list built
 * into the app.
 */
export async function loadRegions(): Promise<JourneyRegion[]> {
  try {
    const { data, error } = await withTimeout(
      supabase.from('regions').select('*').order('number', { ascending: true }),
    );
    if (error) throw new Error(error.message);

    const regions = (data ?? []) as JourneyRegion[];
    if (regions.length > 0) await cacheRegions(regions);
    return regions;
  } catch {
    return getCachedRegions();
  }
}

/**
 * Last line of defence. Even if a cached row were somehow stale, or the query
 * above were ever changed carelessly, nothing but a published word reaches a
 * screen.
 */
function isPublished(word: LearnerWord): boolean {
  return word.status === LEARNER_VISIBLE_STATUS;
}

interface RawWord extends Omit<LearnerWord, 'examples'> {
  word_examples?: LearnerWord['examples'] | null;
}

function toLearnerWord(row: unknown): LearnerWord {
  const { word_examples, ...word } = row as RawWord;
  return { ...word, examples: word_examples ?? [] } as LearnerWord;
}
