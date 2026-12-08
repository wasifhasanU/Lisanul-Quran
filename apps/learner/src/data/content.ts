import {
  LEARNER_VISIBLE_STATUS,
  type Feeling,
  type FeelingCard,
  type Hero,
  type PublishedChapter,
  type PublishedStory,
} from '@lisanul/shared';
import { supabase } from '../supabase.ts';
import { cacheContent, getCachedContent } from '../store/db.ts';

/**
 * The content library, as the learner app reads it.
 *
 * Two rules again, the same two as the words:
 *   - published only (CLAUDE.md rule 2). Row Level Security enforces it; the
 *     filter below is a second layer and never the only one, and a last check
 *     runs over whatever comes back, cache included.
 *   - it has to work offline (rule 5), so everything that arrives is kept on
 *     the device and the device is what is read when the network is gone.
 *
 * Until an expert publishes something, every one of these returns nothing, and
 * the screens say so plainly. An empty library is the correct state, not an
 * error.
 */

/**
 * The same patience the words are given. Declared here rather than borrowed
 * from `words.ts` so the library does not depend on that module at all.
 */
const NETWORK_TIMEOUT_MS = 5_000;

function withTimeout<T>(work: PromiseLike<T>, ms = NETWORK_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No response within ${ms}ms`)), ms);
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

const STORY_SELECT =
  'id, slug, title_en, title_bn, blurb_en, blurb_bn, body_en, body_bn, minutes, region, ' +
  'sort_order, narration_path, illustration_path, status, published_at, sources, ' +
  'created_at, updated_at, created_by, reviewed_by, ' +
  'story_ayahs(id, story_id, surah, ayah, arabic_text, translation_en, translation_bn, ' +
  'translation_source, sort_order, created_at, updated_at)';

/** Published stories, with the ayahs they quote. */
export async function loadStories(): Promise<PublishedStory[]> {
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('stories')
        .select(STORY_SELECT)
        .eq('status', LEARNER_VISIBLE_STATUS)
        .order('sort_order', { ascending: true }),
    );
    if (error) throw new Error(error.message);

    const stories = ((data ?? []) as unknown as PublishedStory[]).filter(isPublished);
    await cacheContent('stories', stories);
    return stories;
  } catch {
    return (await getCachedContent<PublishedStory>('stories')).filter(isPublished);
  }
}

/**
 * The words on the jar.
 *
 * Labels rather than content, so there is no published filter — but they are
 * cached for the same reason as everything else here.
 */
export async function loadFeelings(): Promise<Feeling[]> {
  try {
    const { data, error } = await withTimeout(
      supabase.from('feelings').select('*').order('sort_order', { ascending: true }),
    );
    if (error) throw new Error(error.message);

    const feelings = (data ?? []) as Feeling[];
    if (feelings.length > 0) await cacheContent('feelings', feelings);
    return feelings;
  } catch {
    return getCachedContent<Feeling>('feelings');
  }
}

/** The cards behind the jar. */
export async function loadFeelingCards(): Promise<FeelingCard[]> {
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('feeling_cards')
        .select('*')
        .eq('status', LEARNER_VISIBLE_STATUS)
        .order('sort_order', { ascending: true }),
    );
    if (error) throw new Error(error.message);

    const cards = ((data ?? []) as FeelingCard[]).filter(isPublished);
    await cacheContent('feelingCards', cards);
    return cards;
  } catch {
    return (await getCachedContent<FeelingCard>('feelingCards')).filter(isPublished);
  }
}

/**
 * The chapters of Hudhud's own journey.
 *
 * Published chapters only, like everything else. Whether a chapter is sealed
 * is the app's business rather than the database's, because how far along the
 * path a learner is lives on the device (see the note in the migration).
 */
export async function loadChapters(): Promise<PublishedChapter[]> {
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('chapters')
        .select('*')
        .eq('status', LEARNER_VISIBLE_STATUS)
        .order('number', { ascending: true }),
    );
    if (error) throw new Error(error.message);

    const chapters = ((data ?? []) as PublishedChapter[]).filter(isPublished);
    await cacheContent('chapters', chapters);
    return chapters;
  } catch {
    return (await getCachedContent<PublishedChapter>('chapters')).filter(isPublished);
  }
}

/** The people a learner can be told they remind Hudhud of. */
export async function loadHeroes(): Promise<Hero[]> {
  try {
    const { data, error } = await withTimeout(
      supabase
        .from('heroes')
        .select('*')
        .eq('status', LEARNER_VISIBLE_STATUS)
        .order('sort_order', { ascending: true }),
    );
    if (error) throw new Error(error.message);

    const heroes = ((data ?? []) as Hero[]).filter(isPublished);
    await cacheContent('heroes', heroes);
    return heroes;
  } catch {
    return (await getCachedContent<Hero>('heroes')).filter(isPublished);
  }
}

/**
 * Last line of defence, the same one the words have: even a stale cached row,
 * or a query changed carelessly later, cannot put unpublished writing on a
 * learner's screen.
 */
function isPublished<T extends { status: string }>(row: T): boolean {
  return row.status === LEARNER_VISIBLE_STATUS;
}
