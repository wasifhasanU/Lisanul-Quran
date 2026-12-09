import Dexie, { type EntityTable } from 'dexie';
import type {
  Feeling,
  FeelingCard,
  Hero,
  JourneyRegion,
  PublishedChapter,
  PublishedStory,
  Surah,
} from '@lisanul/shared';
import type { LearnerWord } from '../data/types.ts';
import type { CircleMembership, CircleState } from '../domain/circle.ts';
import type { Gift } from '../domain/gifts.ts';
import { NO_DETAILS, type LearnerDetails } from '../domain/learner.ts';
import { newSrsState, type SrsState } from '../domain/srs.ts';
import { newStreakState, readStreak, type StreakState } from '../domain/streak.ts';
import type { DailyGoalMinutes } from '../domain/xp.ts';
import type { Language } from '../data/types.ts';

/**
 * On-device storage.
 *
 * Everything the learner app needs to run a lesson lives here, so lessons,
 * review and progress work with no network (CLAUDE.md rule 5). There is no
 * sign-in today: progress belongs to this device.
 */

export type ThemePreference = 'light' | 'dark' | 'system';
export type TextSize = 'small' | 'medium' | 'large';

export interface Settings {
  id: 'settings';
  language: Language;
  dailyGoalMinutes: DailyGoalMinutes;
  showTransliteration: boolean;
  soundEffects: boolean;
  vibration: boolean;
  theme: ThemePreference;
  textSize: TextSize;
  onboarded: boolean;
  /**
   * The learner's own details — a name, an address, a parent's consent.
   *
   * Kept here with the rest of the settings because that is all they are:
   * device settings. They are never written to Supabase, and the only time
   * any of them leaves the device is when the learner asks for a gift to be
   * emailed (see `domain/learner.ts`).
   */
  details: LearnerDetails;
}

export interface WordProgress {
  wordId: string;
  srs: SrsState;
  /** First time the word was introduced in a lesson. */
  learnedAt: string;
}

export interface Stats {
  id: 'stats';
  xp: number;
  /** XP earned per local date, for the daily-goal ring. */
  xpByDate: Record<string, number>;
  streak: StreakState;
  lessonsCompleted: string[];
  /**
   * Lessons finished one after another with nothing missed. Only ever read to
   * decide whether a moment is worth marking (see `domain/heroes.ts`); it is
   * shown nowhere, and nothing is ever taken away for breaking it.
   */
  perfectRun: number;
}

export interface CachedWord {
  id: string;
  word: LearnerWord;
  cachedAt: string;
}

export interface CachedSurah {
  number: number;
  surah: Surah;
  cachedAt: string;
}

/**
 * A gift the learner has been given.
 *
 * Kept on the device with everything else: there is no sign-in, so a gift
 * belongs to this device the way the progress does.
 */
export interface StoredGift extends Gift {
  /** Looked at least once, so the vault can mark what is new. */
  seen: boolean;
  /**
   * When a gift meant for somebody else was given, where it has been
   * (spec 3.3). Absent on every other kind, and on gifts kept before giving
   * existed. Who it went to is deliberately not here — see `domain/giving.ts`.
   */
  givenAt?: string | null;
}

export interface CachedRegion {
  key: string;
  region: JourneyRegion;
  cachedAt: string;
}

/**
 * A word's recitation URL, remembered so the lookup runs once per device.
 *
 * Only the URL is kept, never the audio: Quran Foundation's terms do not
 * permit their recordings to be copied or re-hosted. `url` is null when the
 * lookup came back with no recording for that word, which is also worth
 * remembering so the app does not ask again on every card.
 */
export interface CachedAudio {
  key: string;
  url: string | null;
  /**
   * Which Quran Foundation environment answered.
   *
   * It matters because "this word has no recording" is only true of the
   * dataset that said so. Pre-live carries Al-Fatihah and Al-Baqarah alone, so
   * every other word came back empty; when the switch to production was made,
   * every one of those stored answers became wrong. Recording which
   * environment spoke lets a stale "no" be spotted and asked again.
   */
  environment: string | null;
  cachedAt: string;
}

export interface Meta {
  id: 'meta';
  lastSyncedAt: string | null;
}

/**
 * The family circle, as this device knows it (spec 2.4).
 *
 * Three rows at most, and every one of them can be thrown away without losing
 * a thing that matters: the membership is how this device proves it is itself,
 * the state is the last thing the circle said, and the queue is the days that
 * have not reached it yet — because a circle has to survive a flight too
 * (CLAUDE.md rule 5).
 */
export interface StoredCircle extends CircleMembership {
  id: 'circle';
}

export interface StoredCircleState {
  id: 'circle';
  state: CircleState;
  syncedAt: string;
}

/** A day studied that has not reached the circle yet. */
export interface PendingDay {
  day: string;
  lessons: number;
}

/**
 * The content library, kept on the device.
 *
 * Stories, the words on the jar, the cards behind them and the heroes: all of
 * it published, all of it cached, because a learner who is sad on a train with
 * no signal should still be able to open the jar (CLAUDE.md rule 5).
 */
export interface CachedContent<T> {
  id: string;
  row: T;
  cachedAt: string;
}

/** A hero a learner has been told about, and when. */
export interface MetHero {
  slug: string;
  trait: string;
  metAt: string;
  seen: boolean;
}

/**
 * A feelings card the learner kept.
 *
 * Only the id of the card and when it was kept: the card itself is published
 * content and is read from the library, so a keepsake never becomes a second,
 * stale copy of someone's writing.
 */
export interface SavedCard {
  id: string;
  feeling: string;
  savedAt: string;
}

const db = new Dexie('lisanul-quran') as Dexie & {
  settings: EntityTable<Settings, 'id'>;
  progress: EntityTable<WordProgress, 'wordId'>;
  stats: EntityTable<Stats, 'id'>;
  words: EntityTable<CachedWord, 'id'>;
  surahs: EntityTable<CachedSurah, 'number'>;
  regions: EntityTable<CachedRegion, 'key'>;
  gifts: EntityTable<StoredGift, 'id'>;
  stories: EntityTable<CachedContent<PublishedStory>, 'id'>;
  feelings: EntityTable<CachedContent<Feeling>, 'id'>;
  feelingCards: EntityTable<CachedContent<FeelingCard>, 'id'>;
  heroes: EntityTable<CachedContent<Hero>, 'id'>;
  chapters: EntityTable<CachedContent<PublishedChapter>, 'id'>;
  metHeroes: EntityTable<MetHero, 'slug'>;
  savedCards: EntityTable<SavedCard, 'id'>;
  audio: EntityTable<CachedAudio, 'key'>;
  meta: EntityTable<Meta, 'id'>;
  circle: EntityTable<StoredCircle, 'id'>;
  circleState: EntityTable<StoredCircleState, 'id'>;
  circleQueue: EntityTable<PendingDay, 'day'>;
};

db.version(1).stores({
  settings: 'id',
  progress: 'wordId',
  stats: 'id',
  words: 'id',
  meta: 'id',
});

// Surah names arrived later. Dexie keeps the earlier stores and the data in
// them; only the new table is added, so nobody loses their progress.
db.version(2).stores({
  surahs: 'number',
});

// Audio URLs arrived later still. Same again: only the new table is added.
db.version(3).stores({
  audio: 'key',
});

// The journey's regions, when the course became one path through places.
db.version(4).stores({
  regions: 'key',
});

// Gifts, when there was something to be given.
db.version(5).stores({
  gifts: 'id, kind, earnedAt',
});

// The content library: stories, the jar, and the people a learner is told
// they remind Hudhud of.
db.version(6).stores({
  stories: 'id',
  feelings: 'id',
  feelingCards: 'id',
  heroes: 'id',
  metHeroes: 'slug, trait, metAt',
});

// Kept cards came with the jar itself, a version later: a learner who had
// already opened the app keeps everything they had.
db.version(7).stores({
  savedCards: 'id, savedAt',
});

// Hudhud's own story, kept on the device like the rest of the library: a
// chapter earned on the train is a chapter that opens on the train.
db.version(8).stores({
  chapters: 'id',
});

// A family circle arrived last of all, and is the only thing here that has an
// outside: three small tables, added like the rest without disturbing anything
// already on the device.
db.version(9).stores({
  circle: 'id',
  circleState: 'id',
  circleQueue: 'day',
});

export { db };

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  language: 'bn',
  dailyGoalMinutes: 10,
  showTransliteration: true,
  soundEffects: true,
  vibration: true,
  theme: 'system',
  textSize: 'medium',
  onboarded: false,
  details: NO_DETAILS,
};

export function defaultStats(): Stats {
  return {
    id: 'stats',
    xp: 0,
    xpByDate: {},
    streak: newStreakState(),
    lessonsCompleted: [],
    perfectRun: 0,
  };
}

export function newProgress(wordId: string, now: Date): WordProgress {
  return { wordId, srs: newSrsState(), learnedAt: now.toISOString() };
}

export async function getSettings(): Promise<Settings> {
  const stored = await db.settings.get('settings');
  if (!stored) return DEFAULT_SETTINGS;
  // Details arrived after the first learners did; theirs are simply empty.
  return { ...stored, details: { ...NO_DETAILS, ...stored.details } };
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next = { ...current, ...patch, id: 'settings' as const };
  await db.settings.put(next);
  return next;
}

export async function getStats(): Promise<Stats> {
  const stored = await db.stats.get('stats');
  if (!stored) return defaultStats();
  // Streaks were kept with freezes before feathers; `readStreak` carries a
  // stored one across without anybody losing what they had.
  return {
    ...stored,
    streak: readStreak(stored.streak),
    // Counted only from the version that added it; a learner mid-run before
    // then simply starts the count there.
    perfectRun: stored.perfectRun ?? 0,
  };
}

/**
 * Keeps a gift, once.
 *
 * Gift ids name what earned them — this lesson, that place — so finishing the
 * same lesson again gives nothing twice, and the one already kept kept its
 * own date.
 */
export async function keepGifts(gifts: readonly Gift[]): Promise<Gift[]> {
  const given: Gift[] = [];
  for (const gift of gifts) {
    if (await db.gifts.get(gift.id)) continue;
    await db.gifts.put({ ...gift, seen: false });
    given.push(gift);
  }
  return given;
}

export async function getGifts(): Promise<StoredGift[]> {
  return db.gifts.toArray();
}

export async function markGiftSeen(id: string): Promise<void> {
  await db.gifts.update(id, { seen: true });
}

/**
 * Records that a gift to give has been given.
 *
 * The date only. The card carries a name because the learner wrote one on it;
 * the device keeps no note of whose it was.
 */
/**
 * The circle, on the device.
 *
 * Nothing here is a secret of anybody else's: the membership proves this
 * device is this member, and the state is what the circle itself said when it
 * was last reachable.
 */
export async function getCircle(): Promise<CircleMembership | null> {
  const row = await db.circle.get('circle');
  if (!row) return null;
  const { id: _row, ...membership } = row;
  return membership;
}

export async function saveCircle(membership: CircleMembership): Promise<void> {
  await db.circle.put({ ...membership, id: 'circle' });
}

export async function forgetCircle(): Promise<void> {
  await Promise.all([db.circle.clear(), db.circleState.clear(), db.circleQueue.clear()]);
}

export async function getCircleState(): Promise<StoredCircleState | null> {
  return (await db.circleState.get('circle')) ?? null;
}

export async function cacheCircleState(state: CircleState): Promise<void> {
  await db.circleState.put({ id: 'circle', state, syncedAt: new Date().toISOString() });
}

/**
 * Remembers a day studied until the circle has heard about it.
 *
 * Added to, never replaced: two lessons on a plane are two lessons when the
 * plane lands.
 */
export async function queueCircleDay(day: string, lessons: number): Promise<void> {
  const waiting = await db.circleQueue.get(day);
  await db.circleQueue.put({ day, lessons: (waiting?.lessons ?? 0) + lessons });
}

export async function queuedCircleDays(): Promise<PendingDay[]> {
  return db.circleQueue.toArray();
}

export async function clearQueuedDay(day: string): Promise<void> {
  await db.circleQueue.delete(day);
}

export async function markGiftGiven(id: string, when: Date): Promise<void> {
  await db.gifts.update(id, { givenAt: when.toISOString() });
}

// ---------------------------------------------------------------------------
// The content library on the device
// ---------------------------------------------------------------------------

type ContentTable = 'stories' | 'feelings' | 'feelingCards' | 'heroes' | 'chapters';

/** Replaces what is cached for one kind: the library is small and whole. */
export async function cacheContent<T extends { id?: string; key?: string }>(
  table: ContentTable,
  rows: readonly T[],
): Promise<void> {
  const at = new Date().toISOString();
  const kept = rows.map((row) => ({ id: String(row.id ?? row.key), row, cachedAt: at }));
  const store = db[table] as unknown as EntityTable<CachedContent<unknown>, 'id'>;
  await db.transaction('rw', store, async () => {
    await store.clear();
    await store.bulkPut(kept);
  });
}

export async function getCachedContent<T>(table: ContentTable): Promise<T[]> {
  const store = db[table] as unknown as EntityTable<CachedContent<T>, 'id'>;
  return (await store.toArray()).map((entry) => entry.row);
}

/** The cards a learner kept, newest first. */
export async function getSavedCards(): Promise<SavedCard[]> {
  const kept = await db.savedCards.toArray();
  return kept.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** Keeps a card, or lets it go again. Keeping twice changes nothing. */
export async function saveCard(id: string, feeling: string): Promise<void> {
  await db.savedCards.put({ id, feeling, savedAt: new Date().toISOString() });
}

export async function unsaveCard(id: string): Promise<void> {
  await db.savedCards.delete(id);
}

/** The heroes a learner has already been told about, so names rarely repeat. */
export async function getMetHeroes(): Promise<MetHero[]> {
  return db.metHeroes.toArray();
}

export async function meetHero(slug: string, trait: string): Promise<MetHero> {
  const met: MetHero = { slug, trait, metAt: new Date().toISOString(), seen: false };
  await db.metHeroes.put(met);
  return met;
}

export async function markHeroSeen(slug: string): Promise<void> {
  await db.metHeroes.update(slug, { seen: true });
}

export async function saveStats(stats: Stats): Promise<void> {
  await db.stats.put(stats);
}

export async function getAllProgress(): Promise<WordProgress[]> {
  return db.progress.toArray();
}

export async function putProgress(progress: WordProgress): Promise<void> {
  await db.progress.put(progress);
}

/**
 * The published words, on the device.
 *
 * `whole` says whether `words` is the entire published course or only part of
 * it, and it decides whether anything is removed. It has to be asked, because
 * the two mistakes here are not the same size.
 *
 * Writing without removing — which is what this did until now — leaves a word
 * on the device after it stops being published. The learner keeps meeting it;
 * it has no region any more, so the path grows a nameless region at the end
 * holding whatever was retired, and nothing in the app can account for it.
 * That is how Region 15 appeared: thirty words retired by an import in
 * December stayed on every device that had them.
 *
 * Removing when the course was only partly received is worse. A truncated
 * fetch would look exactly like a course that had shrunk, and the words a
 * learner needs on a plane would be deleted by a request that half succeeded
 * (CLAUDE.md rule 5). So nothing is removed unless the caller knows it has
 * everything, and when in doubt a stale word is kept rather than a real one
 * destroyed.
 */
export async function cacheWords(
  words: readonly LearnerWord[],
  { whole }: { whole: boolean },
): Promise<void> {
  const cachedAt = new Date().toISOString();
  const rows = words.map((word) => ({ id: word.id, word, cachedAt }));

  await db.transaction('rw', db.words, async () => {
    if (whole) {
      const published = new Set(rows.map((row) => row.id));
      const retired = (await db.words.toCollection().primaryKeys()).filter(
        (id) => !published.has(id),
      );
      if (retired.length > 0) await db.words.bulkDelete(retired);
    }
    await db.words.bulkPut(rows);
  });

  await db.meta.put({ id: 'meta', lastSyncedAt: cachedAt });
}

export async function getCachedWords(): Promise<LearnerWord[]> {
  const rows = await db.words.toArray();
  return rows.map((row) => row.word);
}

export async function cacheSurahs(surahs: readonly Surah[]): Promise<void> {
  const cachedAt = new Date().toISOString();
  await db.surahs.bulkPut(surahs.map((surah) => ({ number: surah.number, surah, cachedAt })));
}

/**
 * The journey's regions, cached like the words.
 *
 * The path is drawn from them — a place's name, and the colours its stretch is
 * drawn in — so they have to be on the device for the path to look like itself
 * on a plane (CLAUDE.md rule 5).
 */
export async function cacheRegions(regions: readonly JourneyRegion[]): Promise<void> {
  const cachedAt = new Date().toISOString();
  await db.regions.bulkPut(regions.map((region) => ({ key: region.key, region, cachedAt })));
}

export async function getCachedRegions(): Promise<JourneyRegion[]> {
  const rows = await db.regions.toArray();
  return rows.map((row) => row.region).sort((a, b) => a.number - b.number);
}

export async function getCachedSurahs(): Promise<Surah[]> {
  const rows = await db.surahs.toArray();
  return rows.map((row) => row.surah);
}

/**
 * How long a "there is no recording" answer is trusted.
 *
 * A URL never changes, so a positive answer is kept for good. A negative one
 * is a statement about the dataset on the day it was given — the environment
 * can change, and Quran Foundation can add recordings — so it is re-checked
 * after a day rather than believed forever.
 */
export const NEGATIVE_AUDIO_TTL_MS = 24 * 60 * 60 * 1000;

/** `undefined` means never looked up; `null` means looked up and there is none. */
export async function getCachedAudioUrl(
  key: string,
  environment: string | null = null,
  now = Date.now(),
): Promise<string | null | undefined> {
  const row = await db.audio.get(key);
  if (!row) return undefined;
  // A URL does not change, so it is believed whoever gave it.
  if (row.url !== null) return row.url;

  // A negative is believed only when it is known to have come from the dataset
  // that is answering today. Until this session has heard from the function
  // once, that is not known, so the first silent word of a session is asked
  // again — and every later one is then answered from here. Rows written
  // before environments were recorded never match, which is what makes the
  // switch to production take effect rather than leaving words mute.
  if (environment === null || row.environment !== environment) return undefined;

  const age = now - Date.parse(row.cachedAt);
  if (!Number.isFinite(age) || age > NEGATIVE_AUDIO_TTL_MS) return undefined;

  return null;
}

export async function cacheAudioUrl(
  key: string,
  url: string | null,
  environment: string | null = null,
): Promise<void> {
  await db.audio.put({ key, url, environment, cachedAt: new Date().toISOString() });
}

export async function getLastSyncedAt(): Promise<string | null> {
  return (await db.meta.get('meta'))?.lastSyncedAt ?? null;
}

/** Used by Settings -> reset, and by tests. */
export async function clearAll(): Promise<void> {
  await Promise.all([
    db.settings.clear(),
    db.progress.clear(),
    db.stats.clear(),
    db.words.clear(),
    db.surahs.clear(),
    db.regions.clear(),
    db.gifts.clear(),
    db.audio.clear(),
    db.stories.clear(),
    db.feelings.clear(),
    db.feelingCards.clear(),
    db.heroes.clear(),
    db.metHeroes.clear(),
    db.savedCards.clear(),
    db.chapters.clear(),
    db.meta.clear(),
    db.circle.clear(),
    db.circleState.clear(),
    db.circleQueue.clear(),
  ]);
}
