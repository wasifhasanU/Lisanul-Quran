import type { ContentStatus, Feeling, HeroTrait } from '@lisanul/shared';
import { supabase } from '../supabase.ts';

/**
 * The content library, from the portal: stories, feelings cards, heroes and
 * the chapters of Hudhud's own journey.
 *
 * Everything goes through the signed-in expert's own session, so Row Level
 * Security decides what they may see and change. Nothing here fills a field
 * in for them — an empty field is correct until an expert writes it, and a
 * plausible-looking invented one is a defect (CLAUDE.md rule 1).
 */

export type ContentKind = 'stories' | 'feeling_cards' | 'heroes' | 'chapters';

export const CONTENT_KINDS: ContentKind[] = [
  'stories',
  'feeling_cards',
  'heroes',
  'chapters',
];

interface Common {
  id: string;
  status: ContentStatus;
  sort_order: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  sources: Record<string, string>;
}

export interface PortalStory extends Common {
  slug: string;
  title_en: string;
  title_bn: string;
  blurb_en: string;
  blurb_bn: string;
  body_en: string;
  body_bn: string;
  minutes: number | null;
  region: string | null;
  narration_path: string | null;
  illustration_path: string | null;
  story_ayahs: PortalStoryAyah[];
}

export interface PortalStoryAyah {
  id: string;
  story_id: string;
  surah: number;
  ayah: number;
  arabic_text: string;
  translation_en: string | null;
  translation_bn: string | null;
  translation_source: string | null;
  sort_order: number;
}

export interface PortalFeelingCard extends Common {
  feeling: string;
  surah: number;
  ayah: number;
  arabic_text: string;
  translation_en: string;
  translation_bn: string;
  translation_source: string | null;
  lesson_en: string;
  lesson_bn: string;
  comfort_en: string;
  comfort_bn: string;
}

export interface PortalHero extends Common {
  slug: string;
  name_en: string;
  name_bn: string;
  era_en: string;
  era_bn: string;
  trait: HeroTrait;
  because_en: string;
  because_bn: string;
  body_en: string;
  body_bn: string;
  narration_path: string | null;
  illustration_path: string | null;
}

/**
 * A chapter of the storyline (spec 3.2).
 *
 * Ordered by `number`, not `sort_order`: a chapter's place in the story is
 * shown to the learner ("Chapter 3"), so it is the thing itself rather than a
 * shelf's tidiness, and the table has no `sort_order` at all.
 */
export interface PortalChapter extends Omit<Common, 'sort_order'> {
  slug: string;
  number: number;
  region: string | null;
  is_ending: boolean;
  title_en: string;
  title_bn: string;
  body_en: string;
  body_bn: string;
  scene_path: string | null;
  narration_path: string | null;
}

export type ContentRow = PortalStory | PortalFeelingCard | PortalHero | PortalChapter;

const STORY_SELECT =
  'id, slug, title_en, title_bn, blurb_en, blurb_bn, body_en, body_bn, minutes, region, ' +
  'sort_order, narration_path, illustration_path, status, published_at, sources, ' +
  'created_at, updated_at, ' +
  'story_ayahs(id, story_id, surah, ayah, arabic_text, translation_en, translation_bn, ' +
  'translation_source, sort_order)';

const FEELING_CARD_SELECT =
  'id, feeling, surah, ayah, arabic_text, translation_en, translation_bn, translation_source, ' +
  'lesson_en, lesson_bn, comfort_en, comfort_bn, sort_order, status, published_at, sources, ' +
  'created_at, updated_at';

const HERO_SELECT =
  'id, slug, name_en, name_bn, era_en, era_bn, trait, because_en, because_bn, body_en, body_bn, ' +
  'narration_path, illustration_path, sort_order, status, published_at, sources, ' +
  'created_at, updated_at';

const CHAPTER_SELECT =
  'id, slug, number, region, is_ending, title_en, title_bn, body_en, body_bn, ' +
  'scene_path, narration_path, status, published_at, sources, created_at, updated_at';

const SELECT: Record<ContentKind, string> = {
  stories: STORY_SELECT,
  feeling_cards: FEELING_CARD_SELECT,
  heroes: HERO_SELECT,
  chapters: CHAPTER_SELECT,
};

/** What each kind is shown in the order of. */
const ORDER_BY: Record<ContentKind, string> = {
  stories: 'sort_order',
  feeling_cards: 'sort_order',
  heroes: 'sort_order',
  chapters: 'number',
};

/** Everything of one kind an expert can see, in the order it is shown in. */
export async function loadContent(kind: ContentKind): Promise<ContentRow[]> {
  const { data, error } = await supabase
    .from(kind)
    .select(SELECT[kind])
    .order(ORDER_BY[kind], { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as ContentRow[];
}

/** The words on the jar. Labels, seeded with the app — never empty. */
export async function loadFeelings(): Promise<Feeling[]> {
  const { data, error } = await supabase
    .from('feelings')
    .select('key, label_en, label_bn, heavy, sort_order, created_at, updated_at')
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Feeling[];
}

/** The places a story can be unlocked at. */
export async function loadRegionKeys(): Promise<Array<{ key: string; name_en: string }>> {
  const { data, error } = await supabase
    .from('regions')
    .select('key, name_en')
    .order('number', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Array<{ key: string; name_en: string }>;
}

/**
 * Starts something new, always as a draft.
 *
 * Only what the row cannot exist without is given a value: a slug to find it
 * by, a feeling for a card to belong to, a trait for a hero. Everything a
 * learner would read is left empty, for an expert to write.
 */
export async function createContent(
  kind: ContentKind,
  seed: Record<string, unknown>,
): Promise<string> {
  const { data, error } = await supabase.from(kind).insert(seed).select('id').single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function saveContent(
  kind: ContentKind,
  id: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const { error } = await supabase.from(kind).update(fields).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteContent(kind: ContentKind, id: string): Promise<void> {
  const { error } = await supabase.from(kind).delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export interface PortalContentComment {
  id: string;
  body: string;
  created_at: string;
  author: string | null;
}

/** What the reviewers have said about this row, newest first. */
export async function loadContentComments(
  kind: ContentKind,
  id: string,
): Promise<PortalContentComment[]> {
  const { data, error } = await supabase
    .from('content_comments')
    .select('id, body, created_at, profiles:author_id(display_name)')
    .eq('kind', kind)
    .eq('target_id', id)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => {
    // PostgREST returns an embedded row as an array when it cannot prove the
    // relationship is to-one, so take either shape.
    const embedded = row.profiles as
      | { display_name: string | null }
      | Array<{ display_name: string | null }>
      | null;
    const profile = Array.isArray(embedded) ? embedded[0] : embedded;
    return {
      id: row.id as string,
      body: row.body as string,
      created_at: row.created_at as string,
      author: profile?.display_name ?? null,
    };
  });
}

/** A comment, which is also what sending work back to its author requires. */
export async function addContentComment(
  kind: ContentKind,
  id: string,
  body: string,
): Promise<void> {
  const { data } = await supabase.auth.getUser();
  const { error } = await supabase
    .from('content_comments')
    .insert({ kind, target_id: id, body, author_id: data.user?.id });
  if (error) throw new Error(error.message);
}

// --- a story's ayahs -------------------------------------------------------

export async function addStoryAyah(
  storyId: string,
  ayah: { surah: number; ayah: number; arabic_text: string; sort_order: number },
): Promise<void> {
  const { error } = await supabase.from('story_ayahs').insert({ story_id: storyId, ...ayah });
  if (error) throw new Error(error.message);
}

export async function saveStoryAyah(
  id: string,
  fields: Partial<PortalStoryAyah>,
): Promise<void> {
  const { error } = await supabase.from('story_ayahs').update(fields).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteStoryAyah(id: string): Promise<void> {
  const { error } = await supabase.from('story_ayahs').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
