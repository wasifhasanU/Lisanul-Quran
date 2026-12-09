import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  Feeling,
  FeelingCard,
  Hero,
  JourneyRegion,
  PublishedChapter,
  PublishedStory,
  Surah,
} from '@lisanul/shared';
import {
  loadChapters,
  loadFeelingCards,
  loadFeelings,
  loadHeroes,
  loadStories,
} from '../data/content.ts';
import { FIXTURE_WORDS, fixturesEnabled } from '../data/fixtures.ts';
import { loadPublishedWords, loadRegions, loadSurahs } from '../data/words.ts';
import { giftsFor, type Finished, type Gift } from '../domain/gifts.ts';
import type { CircleMembership, CircleState } from '../domain/circle.ts';
import {
  createCircle,
  fetchCircleState,
  joinCircle,
  leaveCircle,
  pushCircleDay,
  type CircleFailure,
} from '../data/circle.ts';
import { cameBack, heroForMoment, perfectRunAfter, type Moment } from '../domain/heroes.ts';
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
  getMetHeroes,
  getSavedCards,
  getSettings,
  getStats,
  keepGifts,
  cacheCircleState,
  clearQueuedDay,
  forgetCircle,
  getCircle,
  getCircleState,
  markGiftGiven,
  markGiftSeen,
  queueCircleDay,
  queuedCircleDays,
  saveCircle,
  markHeroSeen,
  meetHero,
  newProgress,
  putProgress,
  saveCard,
  saveSettings,
  saveStats,
  unsaveCard,
  type MetHero,
  type SavedCard,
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
  /**
   * The content library, published only, read from the device when the
   * network is gone. Empty until the experts publish, which is correct.
   */
  stories: PublishedStory[];
  /** Hudhud's own story. Which chapters are sealed is the app's business. */
  chapters: PublishedChapter[];
  feelings: Feeling[];
  feelingCards: FeelingCard[];
  heroes: Hero[];
  /** The people this learner has been told about, and whether they looked. */
  metHeroes: MetHero[];
  /** Cards kept from the jar. Only ids and when: the writing stays published. */
  savedCards: SavedCard[];
  keepCard: (id: string, feeling: string) => Promise<void>;
  letCardGo: (id: string) => Promise<void>;
  seeHero: (slug: string) => Promise<void>;
  /**
   * Whether what just happened is worth telling the learner about someone,
   * and who. Null nearly always, and null for certain while nothing is
   * published.
   */
  markMoment: (score: LessonScore) => Promise<Hero | null>;
  /** Every gift this device has been given, newest first in the vault. */
  gifts: StoredGift[];
  /** Hands over whatever a finished lesson has earned, once. */
  awardGifts: (finished: Finished) => Promise<Gift[]>;
  markGiftSeen: (id: string) => Promise<void>;
  /** Records that a gift meant for somebody else has been given. */
  markGiftGiven: (id: string) => Promise<void>;
  /** Spends a feather to bring back the streak that is waiting. */
  restoreStreak: () => Promise<void>;
  xpToday: number;
  resetEverything: () => Promise<void>;

  /**
   * The family circle this device is in, if any (spec 2.4). `circleState` is
   * the last thing the circle itself said, which is what is shown when there
   * is no network.
   */
  circle: CircleMembership | null;
  circleState: CircleState | null;
  circleSyncedAt: string | null;
  startCircle: (name: string) => Promise<'ok' | CircleFailure>;
  enterCircle: (code: string, name: string) => Promise<'ok' | CircleFailure>;
  refreshCircle: () => Promise<void>;
  /** Leaves, and says whether the circle actually heard. */
  exitCircle: () => Promise<boolean>;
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
  const [stories, setStories] = useState<PublishedStory[]>([]);
  const [chapters, setChapters] = useState<PublishedChapter[]>([]);
  const [feelings, setFeelings] = useState<Feeling[]>([]);
  const [feelingCards, setFeelingCards] = useState<FeelingCard[]>([]);
  const [heroes, setHeroes] = useState<Hero[]>([]);
  const [metHeroes, setMetHeroes] = useState<MetHero[]>([]);
  const [savedCards, setSavedCards] = useState<SavedCard[]>([]);
  const [circle, setCircle] = useState<CircleMembership | null>(null);
  const [circleState, setCircleState] = useState<CircleState | null>(null);
  const [circleSyncedAt, setCircleSyncedAt] = useState<string | null>(null);

  /**
   * The membership outside React's state, because finishing a lesson reads it
   * and finishing a lesson must not depend on a render having happened.
   */
  const circleRef = useRef<CircleMembership | null>(null);

  /**
   * The stats as they stand, outside React's state.
   *
   * Everything that changes them reads this and writes a whole new row, rather
   * than computing inside a `setStats` updater: React is free to call an
   * updater more than once, which would count a streak or a run of perfect
   * lessons twice.
   */
  const statsRef = useRef<Stats>(defaultStats());
  const applyStats = useCallback((next: Stats) => {
    statsRef.current = next;
    setStats(next);
    void saveStats(next);
  }, []);

  /**
   * The library, outside React's state as well, so the callbacks that read it
   * keep the same identity from render to render. A caller may then use them
   * in an effect without the effect firing again every time a hero loads.
   */
  const heroesRef = useRef<Hero[]>([]);
  const metRef = useRef<MetHero[]>([]);

  const rememberMet = useCallback((met: MetHero[]) => {
    metRef.current = met;
    setMetHeroes(met);
  }, []);

  /**
   * Catches the circle up: the days that have not reached it, then what it
   * looks like now.
   *
   * Nothing here is allowed to fail loudly. A day that cannot be sent stays in
   * the queue for next time, and a circle that cannot be reached leaves the
   * last known state on screen (CLAUDE.md rule 5). The one answer that is not
   * a network problem is the database saying this device is no longer a
   * member — somebody left, or the circle emptied — and then the membership is
   * dropped rather than kept as a key to nothing.
   */
  const syncCircle = useCallback(async (membership: CircleMembership) => {
    for (const waiting of await queuedCircleDays()) {
      const sent = await pushCircleDay(membership, waiting.day, waiting.lessons);
      if (!sent) break;
      await clearQueuedDay(waiting.day);
    }

    const state = await fetchCircleState(membership);
    if (state === 'unavailable') return;

    if (state === 'no-circle') {
      await forgetCircle();
      circleRef.current = null;
      setCircle(null);
      setCircleState(null);
      setCircleSyncedAt(null);
      return;
    }

    await cacheCircleState(state);
    setCircleState(state);
    setCircleSyncedAt(new Date().toISOString());
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const [loadedSettings, loadedStats, loadedProgress, loadedGifts, met, keptCards] =
        await Promise.all([
          getSettings(),
          getStats(),
          getAllProgress(),
          getGifts(),
          getMetHeroes(),
          getSavedCards(),
        ]);
      if (cancelled) return;

      setSettings(loadedSettings);
      statsRef.current = loadedStats;
      setStats(loadedStats);
      setProgress(new Map(loadedProgress.map((row) => [row.wordId, row])));
      setGifts(loadedGifts);
      metRef.current = met;
      setMetHeroes(met);
      setSavedCards(keptCards);

      // The circle, from the device first so the screen has something to show
      // at once, and from the circle itself afterwards if it can be reached.
      const [joined, lastKnown] = await Promise.all([getCircle(), getCircleState()]);
      if (cancelled) return;
      circleRef.current = joined;
      setCircle(joined);
      if (lastKnown) {
        setCircleState(lastKnown.state);
        setCircleSyncedAt(lastKnown.syncedAt);
      }
      if (joined) void syncCircle(joined);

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

      // The content library, the same way: a story that has not arrived yet
      // costs the shelf one row, so nothing here holds up the path.
      void loadStories().then((loaded) => {
        if (!cancelled) setStories(loaded);
      });
      void loadChapters().then((loaded) => {
        if (!cancelled) setChapters(loaded);
      });
      void loadFeelings().then((loaded) => {
        if (!cancelled) setFeelings(loaded);
      });
      void loadFeelingCards().then((loaded) => {
        if (!cancelled) setFeelingCards(loaded);
      });
      void loadHeroes().then((loaded) => {
        if (cancelled) return;
        heroesRef.current = loaded;
        setHeroes(loaded);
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
  }, [syncCircle]);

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

  /**
   * What the lesson just finished looked like, in the terms a hero moment is
   * read from. Kept in a ref rather than in state because it is read once,
   * right after the lesson, and nothing on screen depends on it.
   */
  const lastMoment = useRef<Moment | null>(null);

  const completeLesson = useCallback(
    async (lessonId: string, score: LessonScore) => {
      const now = new Date();
      const earned = lessonXp(score);
      const today = toLocalDate(now);
      const current = statsRef.current;

      const streak = recordActivity(current.streak, now);
      const perfectRun = perfectRunAfter(current.perfectRun, score);

      lastMoment.current = {
        streak: streak.current,
        perfectRun,
        cameBack: cameBack(current.streak, streak),
        score,
      };

      applyStats({
        ...current,
        xp: current.xp + earned,
        xpByDate: { ...current.xpByDate, [today]: (current.xpByDate[today] ?? 0) + earned },
        streak,
        perfectRun,
        lessonsCompleted: current.lessonsCompleted.includes(lessonId)
          ? current.lessonsCompleted
          : [...current.lessonsCompleted, lessonId],
      });

      // The circle hears that today was studied, and nothing else about the
      // lesson: not the words, not the score, not the XP. Written to the
      // device first, so a lesson done with no signal still counts once there
      // is one.
      const joined = circleRef.current;
      if (joined) {
        await queueCircleDay(today, 1);
        void syncCircle(joined);
      }

      return earned;
    },
    [applyStats, syncCircle],
  );

  /**
   * Whether this moment is worth telling the learner about someone.
   *
   * Rare on purpose: at most one person a week, and only after something that
   * genuinely stands out (see `domain/heroes.ts`). Nothing is ever shown while
   * nothing is published, and that is not an error.
   */
  const markMoment = useCallback(
    async (score: LessonScore): Promise<Hero | null> => {
      const moment: Moment = lastMoment.current ?? {
        streak: statsRef.current.streak.current,
        perfectRun: statsRef.current.perfectRun,
        cameBack: false,
        score,
      };
      lastMoment.current = null;

      const hero = heroForMoment(moment, heroesRef.current, metRef.current, new Date());
      if (!hero) return null;

      await meetHero(hero.slug, hero.trait);
      rememberMet(await getMetHeroes());
      return hero;
    },
    [rememberMet],
  );

  const keepCard = useCallback(async (id: string, feeling: string) => {
    await saveCard(id, feeling);
    setSavedCards(await getSavedCards());
  }, []);

  const letCardGo = useCallback(async (id: string) => {
    await unsaveCard(id);
    setSavedCards(await getSavedCards());
  }, []);

  const seeHero = useCallback(
    async (slug: string) => {
      await markHeroSeen(slug);
      rememberMet(await getMetHeroes());
    },
    [rememberMet],
  );

  /**
   * What a finished lesson earned.
   *
   * Nothing is given twice: a gift's id names the lesson or the place that
   * earned it, so walking a lesson again adds nothing to the vault. A feather
   * arrives as a gift and as a feather in hand at the same time — the card in
   * the vault is the record of it, the feather is the thing itself.
   */
  const awardGifts = useCallback(
    async (finished: Finished) => {
      const given = await keepGifts(giftsFor(finished, new Date()));
      if (given.length === 0) return [];

      setGifts(await getGifts());

      const earnedFeathers = given.filter((gift) => gift.kind === 'feather').length;
      if (earnedFeathers > 0) {
        let streak = statsRef.current.streak;
        for (let i = 0; i < earnedFeathers; i++) streak = earnFeather(streak);
        applyStats({ ...statsRef.current, streak });
      }
      return given;
    },
    [applyStats],
  );

  const seeGift = useCallback(async (id: string) => {
    await markGiftSeen(id);
    setGifts(await getGifts());
  }, []);

  const giveGift = useCallback(async (id: string) => {
    await markGiftGiven(id, new Date());
    setGifts(await getGifts());
  }, []);

  /** Remembers a membership and asks the circle what it looks like. */
  const holdCircle = useCallback(
    async (membership: CircleMembership) => {
      await saveCircle(membership);
      circleRef.current = membership;
      setCircle(membership);
      await syncCircle(membership);
    },
    [syncCircle],
  );

  const startCircle = useCallback(
    async (name: string): Promise<'ok' | CircleFailure> => {
      const made = await createCircle(name);
      if (made === 'unavailable' || made === 'no-circle') return made;
      await holdCircle(made);
      return 'ok';
    },
    [holdCircle],
  );

  const enterCircle = useCallback(
    async (code: string, name: string): Promise<'ok' | CircleFailure> => {
      const joined = await joinCircle(code, name);
      if (joined === 'unavailable' || joined === 'no-circle') return joined;
      await holdCircle(joined);
      return 'ok';
    },
    [holdCircle],
  );

  const refreshCircle = useCallback(async () => {
    const joined = circleRef.current;
    if (joined) await syncCircle(joined);
  }, [syncCircle]);

  /**
   * Leaves the circle, and says whether it heard.
   *
   * The device forgets either way — a learner who has left has left — but the
   * answer is told plainly, because a parent withdrawing their agreement
   * deserves to know whether the child's name has actually gone or whether it
   * will have to be done again with a signal.
   */
  const exitCircle = useCallback(async (): Promise<boolean> => {
    const joined = circleRef.current;
    if (!joined) return true;
    const heard = await leaveCircle(joined);
    await forgetCircle();
    circleRef.current = null;
    setCircle(null);
    setCircleState(null);
    setCircleSyncedAt(null);
    return heard;
  }, []);

  /** Spends a feather on the streak that is waiting, if one still is. */
  const restore = useCallback(async () => {
    const current = statsRef.current;
    const streak = restoreStreak(current.streak, new Date());
    if (streak === current.streak) return;
    applyStats({ ...current, streak });
  }, [applyStats]);

  const resetEverything = useCallback(async () => {
    // Erasing everything on the device means leaving the circle as well: a
    // learner who wipes the app should not be left standing in one.
    const joined = circleRef.current;
    if (joined) await leaveCircle(joined);

    const { clearAll } = await import('./db.ts');
    await clearAll();
    circleRef.current = null;
    setCircle(null);
    setCircleState(null);
    setCircleSyncedAt(null);
    setSettings(DEFAULT_SETTINGS);
    statsRef.current = defaultStats();
    setStats(defaultStats());
    setProgress(new Map());
    setSurahs(new Map());
    setHeroes([]);
    setChapters([]);
    setGifts([]);
    heroesRef.current = [];
    rememberMet([]);
    setSavedCards([]);
  }, [rememberMet]);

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
      markGiftGiven: giveGift,
      restoreStreak: restore,
      stories,
      chapters,
      feelings,
      feelingCards,
      heroes,
      metHeroes,
      savedCards,
      keepCard,
      letCardGo,
      seeHero,
      markMoment,
      xpToday,
      resetEverything,
      circle,
      circleState,
      circleSyncedAt,
      startCircle,
      enterCircle,
      refreshCircle,
      exitCircle,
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
      giveGift,
      restore,
      stories,
      chapters,
      feelings,
      feelingCards,
      heroes,
      metHeroes,
      savedCards,
      keepCard,
      letCardGo,
      seeHero,
      markMoment,
      xpToday,
      resetEverything,
      circle,
      circleState,
      circleSyncedAt,
      startCircle,
      enterCircle,
      refreshCircle,
      exitCircle,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside <AppProvider>');
  return value;
}
