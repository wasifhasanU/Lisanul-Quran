import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { JourneyRegion, Surah } from '@lisanul/shared';
import { FIXTURE_WORDS, fixturesEnabled } from '../data/fixtures.ts';
import { loadPublishedWords, loadRegions, loadSurahs } from '../data/words.ts';
import { giftsFor, type Finished, type Gift } from '../domain/gifts.ts';
import type { LearnerWord } from '../data/types.ts';
import { review, type Grade } from '../domain/srs.ts';
import { earnFeather, recordActivity, restoreStreak, toLocalDate } from '../domain/streak.ts';
import { lessonXp, type LessonScore } from '../domain/xp.ts';
import { applyTheme, watchSystemTheme } from '../ui/theme.ts';
import {
  DEFAULT_SETTINGS,
  defaultStats,
  getAllProgress,
  getGifts,
  getSettings,
  getStats,
  keepGifts,
  markGiftSeen,
  newProgress,
  putProgress,
  saveSettings,
  saveStats,
  type Settings,
  type Stats,
  type StoredGift,
  type WordProgress,
} from './db.ts';

/**
 * One place that owns the learner's state.
 *
 * Reads and writes go to IndexedDB, so everything here keeps working with no
 * network. Word data comes from Supabase when it can and from the cache when
 * it cannot.
 */

interface AppState {
  ready: boolean;
  words: LearnerWord[];
  /** Surah names by number, for citing an example ayah. Empty until loaded. */
  surahs: Map<number, Surah>;
  /**
   * The journey's places, in the order the path travels through them. Empty
   * until loaded, and the path then falls back to the list built into the app.
   */
  regions: JourneyRegion[];
  usingFixtures: boolean;
  offline: boolean;
  lastSyncedAt: string | null;
  settings: Settings;
  stats: Stats;
  progress: Map<string, WordProgress>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  /** Records one graded answer against a word. */
  gradeWord: (wordId: string, grade: Grade) => Promise<void>;
  /** Marks a word as introduced, so it counts as "learned". */
  introduceWord: (wordId: string) => Promise<void>;
  completeLesson: (lessonId: string, score: LessonScore) => Promise<number>;
  /** Every gift this device has been given, newest first in the vault. */
  gifts: StoredGift[];
  /** Hands over whatever a finished lesson has earned, once. */
  awardGifts: (finished: Finished) => Promise<Gift[]>;
  markGiftSeen: (id: string) => Promise<void>;
  /** Spends a feather to bring back the streak that is waiting. */
  restoreStreak: () => Promise<void>;
  xpToday: number;
  resetEverything: () => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [words, setWords] = useState<LearnerWord[]>([]);
  const [surahs, setSurahs] = useState<Map<number, Surah>>(new Map());
  const [regions, setRegions] = useState<JourneyRegion[]>([]);
  const [usingFixtures, setUsingFixtures] = useState(false);
  const [offline, setOffline] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [stats, setStats] = useState<Stats>(defaultStats());
  const [progress, setProgress] = useState<Map<string, WordProgress>>(new Map());
  const [gifts, setGifts] = useState<StoredGift[]>([]);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const [loadedSettings, loadedStats, loadedProgress, loadedGifts] = await Promise.all([
        getSettings(),
        getStats(),
        getAllProgress(),
        getGifts(),
      ]);
      if (cancelled) return;

      setSettings(loadedSettings);
      setStats(loadedStats);
      setProgress(new Map(loadedProgress.map((row) => [row.wordId, row])));
      setGifts(loadedGifts);

      const result = await loadPublishedWords();
      if (cancelled) return;

      // Names are reference data: a missing one costs a card its surah name,
      // nothing more, so this never holds up the app.
      void loadSurahs().then((loaded) => {
        if (!cancelled) setSurahs(new Map(loaded.map((surah) => [surah.number, surah])));
      });

      // The same for the places: without them the path still draws, in the
      // names and colours the app was built with.
      void loadRegions().then((loaded) => {
        if (!cancelled) setRegions(loaded);
      });

      // Fixtures only step in when the database genuinely has nothing and the
      // flag is set. They are never mixed with real content.
      const useFixtures = result.words.length === 0 && fixturesEnabled(import.meta.env);
      setWords(useFixtures ? FIXTURE_WORDS : result.words);
      setUsingFixtures(useFixtures);
      setOffline(result.source === 'cache');
      setLastSyncedAt(result.lastSyncedAt);
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    applyTheme(settings.theme, settings.textSize);
    return watchSystemTheme(() => applyTheme(settings.theme, settings.textSize));
  }, [settings.theme, settings.textSize]);

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings(await saveSettings(patch));
  }, []);

  const introduceWord = useCallback(
    async (wordId: string) => {
      if (progress.has(wordId)) return;
      const entry = newProgress(wordId, new Date());
      await putProgress(entry);
      setProgress((current) => new Map(current).set(wordId, entry));
    },
    [progress],
  );

  const gradeWord = useCallback(async (wordId: string, grade: Grade) => {
    const now = new Date();
    setProgress((current) => {
      const existing = current.get(wordId) ?? newProgress(wordId, now);
      const next: WordProgress = { ...existing, srs: review(existing.srs, grade, now) };
      void putProgress(next);
      const map = new Map(current);
      map.set(wordId, next);
      return map;
    });
  }, []);

  const completeLesson = useCallback(async (lessonId: string, score: LessonScore) => {
    const now = new Date();
    const earned = lessonXp(score);
    const today = toLocalDate(now);

    let nextStats: Stats = defaultStats();
    setStats((current) => {
      nextStats = {
        ...current,
        xp: current.xp + earned,
        xpByDate: { ...current.xpByDate, [today]: (current.xpByDate[today] ?? 0) + earned },
        streak: recordActivity(current.streak, now),
        lessonsCompleted: current.lessonsCompleted.includes(lessonId)
          ? current.lessonsCompleted
          : [...current.lessonsCompleted, lessonId],
      };
      void saveStats(nextStats);
      return nextStats;
    });

    return earned;
  }, []);

  /**
   * What a finished lesson earned.
   *
   * Nothing is given twice: a gift's id names the lesson or the place that
   * earned it, so walking a lesson again adds nothing to the vault. A feather
   * arrives as a gift and as a feather in hand at the same time — the card in
   * the vault is the record of it, the feather is the thing itself.
   */
  const awardGifts = useCallback(async (finished: Finished) => {
    const given = await keepGifts(giftsFor(finished, new Date()));
    if (given.length === 0) return [];

    setGifts(await getGifts());

    const earnedFeathers = given.filter((gift) => gift.kind === 'feather').length;
    if (earnedFeathers > 0) {
      setStats((current) => {
        let streak = current.streak;
        for (let i = 0; i < earnedFeathers; i++) streak = earnFeather(streak);
        const next = { ...current, streak };
        void saveStats(next);
        return next;
      });
    }
    return given;
  }, []);

  const seeGift = useCallback(async (id: string) => {
    await markGiftSeen(id);
    setGifts(await getGifts());
  }, []);

  /** Spends a feather on the streak that is waiting, if one still is. */
  const restore = useCallback(async () => {
    setStats((current) => {
      const streak = restoreStreak(current.streak, new Date());
      if (streak === current.streak) return current;
      const next = { ...current, streak };
      void saveStats(next);
      return next;
    });
  }, []);

  const resetEverything = useCallback(async () => {
    const { clearAll } = await import('./db.ts');
    await clearAll();
    setSettings(DEFAULT_SETTINGS);
    setStats(defaultStats());
    setProgress(new Map());
    setSurahs(new Map());
    setGifts([]);
  }, []);

  const xpToday = stats.xpByDate[toLocalDate(new Date())] ?? 0;

  const value = useMemo<AppState>(
    () => ({
      ready,
      words,
      surahs,
      regions,
      usingFixtures,
      offline,
      lastSyncedAt,
      settings,
      stats,
      progress,
      updateSettings,
      gradeWord,
      introduceWord,
      completeLesson,
      gifts,
      awardGifts,
      markGiftSeen: seeGift,
      restoreStreak: restore,
      xpToday,
      resetEverything,
    }),
    [
      ready,
      words,
      surahs,
      regions,
      usingFixtures,
      offline,
      lastSyncedAt,
      settings,
      stats,
      progress,
      updateSettings,
      gradeWord,
      introduceWord,
      completeLesson,
      gifts,
      awardGifts,
      seeGift,
      restore,
      xpToday,
      resetEverything,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside <AppProvider>');
  return value;
}
