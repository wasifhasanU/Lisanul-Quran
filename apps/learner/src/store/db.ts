import Dexie, { type EntityTable } from 'dexie';
import type { Surah } from '@lisanul/shared';
import type { LearnerWord } from '../data/types.ts';
import { newSrsState, type SrsState } from '../domain/srs.ts';
import { newStreakState, type StreakState } from '../domain/streak.ts';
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
  cachedAt: string;
}

export interface Meta {
  id: 'meta';
  lastSyncedAt: string | null;
}

const db = new Dexie('lisanul-quran') as Dexie & {
  settings: EntityTable<Settings, 'id'>;
  progress: EntityTable<WordProgress, 'wordId'>;
  stats: EntityTable<Stats, 'id'>;
  words: EntityTable<CachedWord, 'id'>;
  surahs: EntityTable<CachedSurah, 'number'>;
  audio: EntityTable<CachedAudio, 'key'>;
  meta: EntityTable<Meta, 'id'>;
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
};

export function defaultStats(): Stats {
  return { id: 'stats', xp: 0, xpByDate: {}, streak: newStreakState(), lessonsCompleted: [] };
}

export function newProgress(wordId: string, now: Date): WordProgress {
  return { wordId, srs: newSrsState(), learnedAt: now.toISOString() };
}

export async function getSettings(): Promise<Settings> {
  return (await db.settings.get('settings')) ?? DEFAULT_SETTINGS;
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings();
  const next = { ...current, ...patch, id: 'settings' as const };
  await db.settings.put(next);
  return next;
}

export async function getStats(): Promise<Stats> {
  return (await db.stats.get('stats')) ?? defaultStats();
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

export async function cacheWords(words: readonly LearnerWord[]): Promise<void> {
  const cachedAt = new Date().toISOString();
  await db.words.bulkPut(words.map((word) => ({ id: word.id, word, cachedAt })));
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

export async function getCachedSurahs(): Promise<Surah[]> {
  const rows = await db.surahs.toArray();
  return rows.map((row) => row.surah);
}

/** `undefined` means never looked up; `null` means looked up and there is none. */
export async function getCachedAudioUrl(key: string): Promise<string | null | undefined> {
  const row = await db.audio.get(key);
  return row ? row.url : undefined;
}

export async function cacheAudioUrl(key: string, url: string | null): Promise<void> {
  await db.audio.put({ key, url, cachedAt: new Date().toISOString() });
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
    db.audio.clear(),
    db.meta.clear(),
  ]);
}
